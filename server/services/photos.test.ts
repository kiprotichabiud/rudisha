import { beforeEach, describe, expect, it, vi } from "vitest";

const { db, tx } = vi.hoisted(() => {
  const tx = {
    report: { findUnique: vi.fn() },
    reportPhoto: {
      count: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
    },
    reportPhotoData: { create: vi.fn(), findUnique: vi.fn() },
  };
  const db = {
    report: tx.report,
    reportPhoto: tx.reportPhoto,
    reportPhotoData: tx.reportPhotoData,
    $transaction: vi.fn(),
  };
  return { db, tx };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ prisma: db }));

import { addPhoto, getPhotoBytes, listPhotos, removePhoto } from "./photos";
import { Forbidden, InvalidState, ValidationFailed } from "./reports";

const reportId = "00000000-0000-4000-8000-000000000001";
const ownerId = "owner";
const validJpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0x00]);

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation((fn) => fn(tx));
  tx.report.findUnique.mockResolvedValue({
    reporterId: ownerId,
    status: "DRAFT",
    type: "LOST",
  });
  tx.reportPhoto.count.mockResolvedValue(0);
  tx.reportPhoto.create.mockResolvedValue({
    id: "photo",
    reportId,
    contentType: "image/jpeg",
    sizeBytes: 4,
    position: 0,
  });
  tx.reportPhoto.findMany.mockResolvedValue([]);
  tx.reportPhoto.findFirst.mockResolvedValue({ id: "photo" });
});

describe("Postgres report photos", () => {
  it("rejects an invalid signature and oversized data regardless of declared type", async () => {
    await expect(
      addPhoto(ownerId, reportId, new TextEncoder().encode("fake jpeg")),
    ).rejects.toBeInstanceOf(ValidationFailed);
    await expect(
      addPhoto(ownerId, reportId, new Uint8Array(1_500_001)),
    ).rejects.toBeInstanceOf(ValidationFailed);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("rejects the fourth photo", async () => {
    tx.reportPhoto.count.mockResolvedValue(3);
    await expect(addPhoto(ownerId, reportId, validJpeg)).rejects.toBeInstanceOf(
      ValidationFailed,
    );
  });

  it("rejects another reporter and non-draft writes", async () => {
    tx.report.findUnique.mockResolvedValueOnce({
      reporterId: "other",
      status: "DRAFT",
      type: "LOST",
    });
    await expect(addPhoto(ownerId, reportId, validJpeg)).rejects.toBeInstanceOf(
      Forbidden,
    );
    tx.report.findUnique.mockResolvedValueOnce({
      reporterId: ownerId,
      status: "OPEN",
      type: "LOST",
    });
    await expect(addPhoto(ownerId, reportId, validJpeg)).rejects.toBeInstanceOf(
      InvalidState,
    );
  });

  it("lists metadata without selecting bytes; only getPhotoBytes selects bytes", async () => {
    await listPhotos(ownerId, reportId);
    expect(tx.reportPhoto.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.not.objectContaining({ bytes: true }),
      }),
    );
    tx.reportPhoto.findUnique.mockResolvedValue({
      id: "photo",
      report: { reporterId: ownerId, type: "LOST", foundMatches: [] },
    });
    tx.reportPhotoData.findUnique.mockResolvedValue({
      bytes: Buffer.from(validJpeg),
    });
    await getPhotoBytes(ownerId, "photo");
    expect(tx.reportPhotoData.findUnique).toHaveBeenCalledWith({
      where: { photoId: "photo" },
      select: { bytes: true },
    });
  });

  it("allows a verified lost-report owner to read the found report photo", async () => {
    tx.reportPhoto.findUnique.mockResolvedValue({
      id: "photo",
      report: {
        reporterId: "finder",
        type: "FOUND",
        foundMatches: [{ id: "verified-match" }],
      },
    });
    tx.reportPhotoData.findUnique.mockResolvedValue({
      bytes: Buffer.from(validJpeg),
    });

    await expect(getPhotoBytes("verified-owner", "photo")).resolves.toEqual({
      bytes: Buffer.from(validJpeg),
      contentType: "image/jpeg",
    });
    expect(tx.reportPhoto.findUnique).toHaveBeenCalledWith({
      where: { id: "photo" },
      select: {
        id: true,
        report: {
          select: {
            reporterId: true,
            type: true,
            foundMatches: {
              where: {
                status: { in: ["VERIFIED", "CLOSED"] },
                lostReport: { reporterId: "verified-owner" },
              },
              take: 1,
              select: { id: true },
            },
          },
        },
      },
    });
  });

  it.each([
    ["suggested match owner", "owner-a"],
    ["unrelated finder", "someone-else"],
  ])("denies photo access to %s", async (_case, userId) => {
    tx.reportPhoto.findUnique.mockResolvedValue({
      id: "photo",
      report: { reporterId: "finder", type: "FOUND", foundMatches: [] },
    });

    await expect(getPhotoBytes(userId, "photo")).rejects.toBeInstanceOf(
      Forbidden,
    );
    expect(tx.reportPhotoData.findUnique).not.toHaveBeenCalled();
  });

  it("supports private photos on found drafts", async () => {
    tx.report.findUnique.mockResolvedValueOnce({
      reporterId: ownerId,
      status: "DRAFT",
      type: "FOUND",
    });
    await expect(addPhoto(ownerId, reportId, validJpeg)).resolves.toMatchObject(
      {
        id: "photo",
      },
    );
  });

  it("deletes metadata and relies on the foreign-key cascade for bytes", async () => {
    await removePhoto(ownerId, reportId, "photo");
    expect(tx.reportPhoto.delete).toHaveBeenCalledWith({
      where: { id: "photo" },
    });
    expect(tx.reportPhotoData).not.toHaveProperty("delete");
  });
});
