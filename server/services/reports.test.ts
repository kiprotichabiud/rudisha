import { beforeEach, describe, expect, it, vi } from "vitest";

const { db } = vi.hoisted(() => ({
  db: {
    $transaction: vi.fn(),
    report: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn() },
  },
  tx: {
    category: { findUnique: vi.fn() },
    area: { findUnique: vi.fn() },
    report: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ prisma: db }));

import {
  Forbidden,
  InvalidState,
  getOwnDraft,
  saveLostDraft,
  submitLostReport,
  ValidationFailed,
} from "./reports";

const ids = {
  categoryId: "00000000-0000-4000-8000-000000000001",
  areaId: "00000000-0000-4000-8000-000000000002",
  reportId: "00000000-0000-4000-8000-000000000003",
  ownerId: "owner-id",
};

const tx = {
  category: { findUnique: vi.fn() },
  area: { findUnique: vi.fn() },
  report: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
};

function draft(overrides: Record<string, unknown> = {}) {
  return {
    id: ids.reportId,
    type: "LOST",
    status: "DRAFT",
    reporterId: ids.ownerId,
    categoryId: ids.categoryId,
    areaId: ids.areaId,
    title: "Phone",
    occurredOn: new Date("2020-11-14T00:00:00.000Z"),
    windowStart: 780,
    windowEnd: 900,
    locationRadiusM: 500,
    specificPlace: null,
    brand: null,
    color: null,
    distinguishingMarks: null,
    privateNotes: null,
    submittedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation((callback) => callback(tx));
  tx.category.findUnique.mockResolvedValue({ active: true });
  tx.area.findUnique.mockResolvedValue({ id: ids.areaId });
  tx.report.findUnique.mockResolvedValue(draft());
  db.report.findUnique.mockResolvedValue(draft());
  tx.report.updateMany.mockResolvedValue({ count: 1 });
  tx.report.findUniqueOrThrow.mockResolvedValue(
    draft({ status: "OPEN", submittedAt: new Date() }),
  );
});

describe("lost report service authorization and state", () => {
  it("allows only the owner to read a draft", async () => {
    db.report.findUnique.mockResolvedValue(draft());
    await expect(
      getOwnDraft("someone-else", ids.reportId),
    ).rejects.toBeInstanceOf(Forbidden);
  });

  it("allows editing only while status is DRAFT", async () => {
    tx.report.findUnique.mockResolvedValue(draft({ status: "OPEN" }));
    await expect(
      saveLostDraft(ids.ownerId, ids.reportId, { title: "Phone" }),
    ).rejects.toBeInstanceOf(InvalidState);
  });

  it("rejects submission of an incomplete draft", async () => {
    tx.report.findUnique.mockResolvedValue(draft({ areaId: null }));
    await expect(
      submitLostReport(ids.ownerId, ids.reportId),
    ).rejects.toBeInstanceOf(ValidationFailed);
  });

  it("sets a complete draft to OPEN and records submittedAt", async () => {
    const submitted = await submitLostReport(ids.ownerId, ids.reportId);
    expect(tx.report.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "OPEN",
          submittedAt: expect.any(Date),
        }),
      }),
    );
    expect(submitted.status).toBe("OPEN");
  });
});
