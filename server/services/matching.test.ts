import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, txMock } = vi.hoisted(() => {
  const tx = {
    report: { findUnique: vi.fn(), updateMany: vi.fn() },
    match: { findUnique: vi.fn(), create: vi.fn(), count: vi.fn() },
    notification: { create: vi.fn() },
  };
  return {
    txMock: tx,
    prismaMock: {
      report: { findMany: vi.fn(), updateMany: vi.fn() },
      match: {
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        updateMany: vi.fn(),
      },
      $transaction: vi.fn(),
    },
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ prisma: prismaMock }));

import {
  createMatch,
  expireMatches,
  findCandidates,
  matchLostReport,
  type MatchingReport,
  type ScoredCandidate,
} from "./matching";
import { figmaFound, figmaLost } from "@/lib/matching/fixtures";
import { scorePair, type MatchReport } from "@/lib/matching";

const lostReport = {
  ...figmaLost,
  id: "lost-1",
  reporterId: "owner-1",
  type: "LOST" as const,
  status: "OPEN" as const,
  categoryId: "category-phone",
  areaId: "area-westlands",
} as MatchingReport;

function candidate(id: string, overrides: Record<string, unknown> = {}) {
  return {
    ...figmaFound,
    id,
    reporterId: `finder-${id}`,
    type: "FOUND" as const,
    status: "OPEN" as const,
    categoryId: lostReport.categoryId,
    areaId: lostReport.areaId,
    ...overrides,
  } as MatchingReport;
}

function scoredCandidate(id: string): ScoredCandidate {
  const report = candidate(id);
  const score = scorePair(lostReport as MatchReport, report as MatchReport);
  return { ...report, score };
}

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation(
    async (callback: (tx: typeof txMock) => unknown) => callback(txMock),
  );
  prismaMock.report.findMany.mockResolvedValue([]);
  prismaMock.report.updateMany.mockResolvedValue({ count: 1 });
  prismaMock.match.count.mockResolvedValue(0);
  prismaMock.match.findMany.mockResolvedValue([]);
  prismaMock.match.updateMany.mockResolvedValue({ count: 0 });
  prismaMock.match.findUnique.mockResolvedValue(null);
  txMock.report.findUnique.mockImplementation(async ({ where }) =>
    where.id === lostReport.id
      ? {
          id: lostReport.id,
          reporterId: lostReport.reporterId,
          type: "LOST",
          status: "OPEN",
          category: { slug: "phone" },
        }
      : {
          id: "found-a",
          reporterId: "finder-a",
          type: "FOUND",
          status: "OPEN",
        },
  );
  txMock.match.findUnique.mockResolvedValue(null);
  txMock.match.create.mockResolvedValue({ id: "match-a" });
  txMock.match.count.mockResolvedValue(1);
  txMock.notification.create.mockResolvedValue({ id: "notification-a" });
  txMock.report.updateMany.mockResolvedValue({ count: 1 });
});

describe("findCandidates", () => {
  it("filters to open found reports in the same category and area, excluding the owner and existing pairs", async () => {
    await findCandidates(lostReport);

    expect(prismaMock.report.findMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: { not: lostReport.id },
        reporterId: { not: lostReport.reporterId },
        type: "FOUND",
        status: "OPEN",
        categoryId: lostReport.categoryId,
        areaId: lostReport.areaId,
        foundMatches: { none: { lostReportId: lostReport.id } },
      }),
      select: expect.any(Object),
    });
  });

  it("uses the 30-day window and allows the preceding calendar day for the two-hour tolerance", async () => {
    await findCandidates(lostReport);
    const query = prismaMock.report.findMany.mock.calls[0]?.[0];
    const where = query?.where as { occurredOn: { gte: Date; lte: Date } };
    const lostDay = lostReport.occurredOn!;
    const day = Date.UTC(
      lostDay.getUTCFullYear(),
      lostDay.getUTCMonth(),
      lostDay.getUTCDate(),
    );

    expect(where.occurredOn.gte.getTime()).toBe(day - 24 * 60 * 60 * 1000);
    expect(where.occurredOn.lte.getTime()).toBe(day + 30 * 24 * 60 * 60 * 1000);
  });

  it("selects only scorer fields and ids, never photos or identifiers", async () => {
    await findCandidates(lostReport);
    const selection = prismaMock.report.findMany.mock.calls[0]?.[0].select;

    expect(Object.keys(selection)).toEqual([
      "id",
      "categoryId",
      "areaId",
      "title",
      "description",
      "specificPlace",
      "locationRadiusM",
      "occurredOn",
      "windowStart",
      "windowEnd",
      "brand",
      "color",
      "distinguishingMarks",
    ]);
    expect(selection).not.toHaveProperty("photos");
    expect(selection).not.toHaveProperty("identifiers");
  });

  it("does not query candidates for a non-open lost report", async () => {
    const result = await findCandidates({
      ...lostReport,
      status: "MATCHED",
    } as MatchingReport);

    expect(result).toEqual([]);
    expect(prismaMock.report.findMany).not.toHaveBeenCalled();
  });
});

describe("matchLostReport", () => {
  it("returns only eligible scores at or above 60, ranked and capped at three", async () => {
    const reports = [
      candidate("found-1"),
      candidate("found-2"),
      candidate("found-3"),
      candidate("found-4", { areaId: "area-cbd" }),
    ];
    prismaMock.report.findMany.mockResolvedValue(reports);

    const results = await matchLostReport(
      lostReport,
      new Date("2026-12-03T00:00:00Z"),
    );

    expect(results).toHaveLength(3);
    expect(
      results.every(({ score }) => score.eligible && score.score >= 60),
    ).toBe(true);
    expect(results.map(({ id }) => id)).toEqual([
      "found-1",
      "found-2",
      "found-3",
    ]);
  });

  it("subtracts unexpired suggested matches from the three-match cap", async () => {
    prismaMock.match.count.mockResolvedValue(2);
    prismaMock.report.findMany.mockResolvedValue([
      candidate("found-1"),
      candidate("found-2"),
    ]);

    const results = await matchLostReport(
      lostReport,
      new Date("2026-12-03T00:00:00Z"),
    );

    expect(results).toHaveLength(1);
    expect(prismaMock.match.count).toHaveBeenCalledWith({
      where: {
        lostReportId: lostReport.id,
        status: "SUGGESTED",
        expiresAt: { gt: new Date("2026-12-03T00:00:00Z") },
      },
    });
  });
});

describe("createMatch and expiry", () => {
  it("creates one suggested match and notifies only the lost reporter in a transaction", async () => {
    const result = await createMatch(
      lostReport.id,
      scoredCandidate("found-a"),
      new Date("2026-12-03T12:00:00Z"),
    );

    expect(result).toEqual({ id: "match-a" });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(txMock.match.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        reference: expect.stringMatching(/^PHO-\d{4}$/),
        lostReportId: lostReport.id,
        foundReportId: "found-a",
        status: "SUGGESTED",
        algoVersion: "v1",
        suggestedAt: new Date("2026-12-03T12:00:00Z"),
        expiresAt: new Date("2026-12-10T12:00:00Z"),
      }),
      select: { id: true },
    });
    expect(txMock.notification.create).toHaveBeenCalledWith({
      data: {
        userId: lostReport.reporterId,
        type: "NEW_MATCH",
        matchId: "match-a",
      },
    });
    expect(txMock.report.updateMany).toHaveBeenCalledWith({
      where: { id: lostReport.id, status: { in: ["OPEN", "MATCHED"] } },
      data: { status: "MATCHED" },
    });
  });

  it("silently skips an existing pair without creating a duplicate notification", async () => {
    txMock.match.findUnique.mockResolvedValue({ id: "existing-match" });

    const result = await createMatch(lostReport.id, scoredCandidate("found-a"));

    expect(result).toBeNull();
    expect(txMock.match.create).not.toHaveBeenCalled();
    expect(txMock.notification.create).not.toHaveBeenCalled();
  });

  it("allows the remaining candidates after the first suggestion marks the lost report MATCHED", async () => {
    txMock.report.findUnique
      .mockResolvedValueOnce({
        id: lostReport.id,
        reporterId: lostReport.reporterId,
        type: "LOST",
        status: "MATCHED",
        category: { slug: "phone" },
      })
      .mockResolvedValueOnce({
        id: "found-b",
        reporterId: "finder-b",
        type: "FOUND",
        status: "OPEN",
      });

    const result = await createMatch(lostReport.id, scoredCandidate("found-b"));

    expect(result).toEqual({ id: "match-a" });
    expect(txMock.match.create).toHaveBeenCalledTimes(1);
    expect(txMock.notification.create).toHaveBeenCalledTimes(1);
  });

  it("expires only suggested matches and recomputes each affected lost report", async () => {
    prismaMock.match.findMany.mockResolvedValue([
      { id: "match-1", lostReportId: "lost-1" },
      { id: "match-2", lostReportId: "lost-1" },
      { id: "match-3", lostReportId: "lost-2" },
    ]);
    prismaMock.match.updateMany.mockResolvedValue({ count: 3 });
    txMock.match.count.mockResolvedValue(0);

    const count = await expireMatches(new Date("2026-12-03T00:00:00Z"));

    expect(count).toBe(3);
    expect(prismaMock.match.updateMany).toHaveBeenCalledWith({
      where: {
        id: { in: ["match-1", "match-2", "match-3"] },
        status: "SUGGESTED",
        expiresAt: { lt: new Date("2026-12-03T00:00:00Z") },
      },
      data: { status: "EXPIRED" },
    });
    expect(prismaMock.report.updateMany).toHaveBeenCalledTimes(2);
    expect(prismaMock.report.updateMany).toHaveBeenCalledWith({
      where: { id: "lost-1", status: { in: ["OPEN", "MATCHED"] } },
      data: { status: "OPEN" },
    });
  });
});
