import { beforeEach, describe, expect, it, vi } from "vitest";

const { report, reportPhoto } = vi.hoisted(() => ({
  report: { findMany: vi.fn(), findFirst: vi.fn() },
  reportPhoto: { findMany: vi.fn() },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({
  prisma: { report, reportPhoto, reportPhotoData: {} },
}));
vi.mock("@/server/services/reports", () => ({
  NotFound: class NotFound extends Error {},
}));

import { getMyReport, listMyReports } from "./my-reports";
import { listOwnReportPhotos } from "./photos";
import { NotFound } from "@/server/services/reports";

const userId = "owner-1";

beforeEach(() => {
  vi.clearAllMocks();
  report.findMany.mockResolvedValue([]);
  report.findFirst.mockResolvedValue(null);
  reportPhoto.findMany.mockResolvedValue([]);
});

describe("listMyReports", () => {
  it("filters by the signed-in owner and uses a minimal select", async () => {
    await listMyReports(userId);

    const query = report.findMany.mock.calls[0]?.[0];
    expect(query.where).toEqual({ reporterId: userId });
    expect(query.take).toBe(50);
    expect(query.orderBy).toEqual({ updatedAt: "desc" });
    for (const privateField of [
      "description",
      "brand",
      "color",
      "distinguishingMarks",
      "identifiers",
      "privateNotes",
      "specificPlace",
    ]) {
      expect(query.select).not.toHaveProperty(privateField);
    }
  });

  it("adds the report type filter when one is requested", async () => {
    await listMyReports(userId, { type: "FOUND" });

    expect(report.findMany.mock.calls[0]?.[0].where).toEqual({
      reporterId: userId,
      type: "FOUND",
    });
  });
});

describe("getMyReport", () => {
  it("looks up only the owner's own report", async () => {
    report.findFirst.mockResolvedValue({ id: "report-1" });

    await getMyReport(userId, "report-1");

    expect(report.findFirst.mock.calls[0]?.[0].where).toEqual({
      id: "report-1",
      reporterId: userId,
    });
  });

  it("reports not-found when the report is missing or belongs to someone else", async () => {
    report.findFirst.mockResolvedValue(null);

    await expect(getMyReport(userId, "other-report")).rejects.toBeInstanceOf(
      NotFound,
    );
  });

  it("never selects expected answers and selects only question prompts", async () => {
    report.findFirst.mockResolvedValue({ id: "report-1" });

    await getMyReport(userId, "report-1");

    const select = report.findFirst.mock.calls[0]?.[0].select;
    expect(JSON.stringify(select)).not.toContain("expectedAnswerEnc");
    expect(select.verificationQuestions.select).toEqual({
      position: true,
      prompt: true,
    });
  });
});

describe("listOwnReportPhotos", () => {
  it("returns metadata for a submitted report, without requiring DRAFT and without bytes", async () => {
    report.findFirst.mockResolvedValue({ id: "report-1" });
    reportPhoto.findMany.mockResolvedValue([
      {
        id: "photo-1",
        reportId: "report-1",
        contentType: "image/jpeg",
        sizeBytes: 10,
        position: 0,
      },
    ]);

    const photos = await listOwnReportPhotos(userId, "report-1");

    expect(photos).toHaveLength(1);
    expect(report.findFirst.mock.calls[0]?.[0].where).toEqual({
      id: "report-1",
      reporterId: userId,
    });
    expect(
      JSON.stringify(reportPhoto.findMany.mock.calls[0]?.[0]),
    ).not.toContain("bytes");
    expect(
      JSON.stringify(reportPhoto.findMany.mock.calls[0]?.[0]),
    ).not.toContain("DRAFT");
  });

  it("rejects photo listing for a report the caller does not own", async () => {
    report.findFirst.mockResolvedValue(null);

    await expect(
      listOwnReportPhotos(userId, "other-report"),
    ).rejects.toBeInstanceOf(NotFound);
    expect(reportPhoto.findMany).not.toHaveBeenCalled();
  });
});
