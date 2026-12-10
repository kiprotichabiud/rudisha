import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, txMock, deleteHandoverMock } = vi.hoisted(() => {
  const tx = {
    match: { findUnique: vi.fn(), update: vi.fn(), count: vi.fn() },
    report: { updateMany: vi.fn() },
    notification: { deleteMany: vi.fn() },
    verificationAttempt: { deleteMany: vi.fn() },
  };
  return {
    txMock: tx,
    prismaMock: { $transaction: vi.fn() },
    deleteHandoverMock: vi.fn(),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/services/handover", () => ({
  deleteHandoverForReset: deleteHandoverMock,
}));

import type { PrismaClient } from "@/generated/prisma/client";
import { resetMatch } from "./match-reset";

const ids = {
  match: "match-1",
  lostReport: "lost-1",
  foundReport: "found-1",
};
const now = new Date("2026-12-11T10:00:00.000Z");

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation((callback) => callback(txMock));
  txMock.match.findUnique.mockResolvedValue({
    id: ids.match,
    status: "CLOSED",
    lostReportId: ids.lostReport,
    foundReportId: ids.foundReport,
  });
  txMock.match.update.mockResolvedValue({});
  txMock.match.count
    .mockResolvedValueOnce(0)
    .mockResolvedValueOnce(1)
    .mockResolvedValueOnce(0);
  txMock.report.updateMany.mockResolvedValue({ count: 1 });
  txMock.notification.deleteMany.mockResolvedValue({ count: 1 });
  txMock.verificationAttempt.deleteMany.mockResolvedValue({ count: 2 });
  deleteHandoverMock.mockResolvedValue({ count: 1 });
});

describe("match:reset", () => {
  it("deletes handover state and restores a completed match and reports", async () => {
    const result = await resetMatch(
      prismaMock as unknown as Pick<PrismaClient, "$transaction">,
      "PHO-1234",
      now,
    );

    expect(deleteHandoverMock).toHaveBeenCalledWith(txMock, ids.match);
    expect(txMock.match.update).toHaveBeenCalledWith({
      where: { id: ids.match },
      data: {
        status: "SUGGESTED",
        claimedAt: null,
        dismissedAt: null,
        ownerSeenAt: null,
        closedAt: null,
        suggestedAt: now,
        expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    expect(txMock.report.updateMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({ id: ids.lostReport }),
        data: { status: "MATCHED", closedAt: null },
      }),
    );
    expect(txMock.report.updateMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({ id: ids.foundReport }),
        data: { status: "OPEN", closedAt: null },
      }),
    );
    expect(txMock.notification.deleteMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: {
          matchId: ids.match,
          type: {
            in: [
              "ANSWERS_SUBMITTED",
              "ANSWERS_APPROVED",
              "ANSWERS_REJECTED",
              "HANDOVER_READY",
              "HANDOVER_COMPLETED",
            ],
          },
        },
      }),
    );
    expect(result).toEqual({
      removedFinderNotifications: 1,
      removedAttempts: 2,
      removedHandovers: 1,
    });
  });

  it("keeps refusing matches outside resettable states", async () => {
    txMock.match.findUnique.mockResolvedValueOnce({
      id: ids.match,
      status: "REJECTED",
      lostReportId: ids.lostReport,
      foundReportId: ids.foundReport,
    });

    await expect(
      resetMatch(
        prismaMock as unknown as Pick<PrismaClient, "$transaction">,
        "PHO-1234",
        now,
      ),
    ).rejects.toThrow(
      "Only claimed, dismissed, or handed-over matches can be reset.",
    );
    expect(deleteHandoverMock).not.toHaveBeenCalled();
  });
});
