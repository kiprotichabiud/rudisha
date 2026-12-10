import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@/generated/prisma/client";

const { db, tx, encryptCode, decryptCode } = vi.hoisted(() => {
  const tx = {
    handover: {
      create: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    match: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    report: { updateMany: vi.fn() },
    notification: { createMany: vi.fn() },
  };
  return {
    tx,
    db: {
      ...tx,
      $transaction: vi.fn(),
    },
    encryptCode: vi.fn((code: string) => `encrypted:${code}`),
    decryptCode: vi.fn((stored: string) => stored.replace("encrypted:", "")),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ prisma: db }));
vi.mock("@/lib/crypto/handover", () => ({
  encryptHandoverCode: encryptCode,
  decryptHandoverCode: decryptCode,
}));

import {
  createHandover,
  backfillVerifiedHandovers,
  deleteHandoverForReset,
  enterCode,
  getHandoverForParty,
  InvalidState,
  NotFound,
  regenerateCode,
  ValidationFailed,
} from "./handover";

const ids = {
  owner: "owner-1",
  finder: "finder-1",
  match: "match-1",
  lostReport: "lost-1",
  foundReport: "found-1",
  handover: "handover-1",
};
const now = new Date("2026-12-10T10:00:00.000Z");
const future = new Date(now.getTime() + 24 * 60 * 60 * 1000);

function partyRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: ids.match,
    reference: "PHO-1234",
    status: "VERIFIED",
    lostReport: { reporterId: ids.owner },
    foundReport: { reporterId: ids.finder },
    ...overrides,
  };
}

function ownerHandover(overrides: Record<string, unknown> = {}) {
  return {
    id: ids.handover,
    status: "PENDING",
    codeEnc: "encrypted:517309",
    failedEntries: 0,
    regenerations: 0,
    codeExpiresAt: future,
    match: {
      id: ids.match,
      reference: "PHO-1234",
      status: "VERIFIED",
      foundReport: {
        id: ids.foundReport,
        title: "A black phone",
        category: { name: "Phone" },
        description: "A private description",
        brand: "Private brand",
        color: "Private colour",
        distinguishingMarks: "Private marks",
        identifiers: "Private serial",
        specificPlace: "Private place",
        itemLocation: "LEFT_AT_PLACE",
        itemLocationNote: "Private place name",
        photos: [{ id: "photo-1", contentType: "image/jpeg", position: 0 }],
      },
    },
    ...overrides,
  };
}

function finderHandover(overrides: Record<string, unknown> = {}) {
  return {
    id: ids.handover,
    status: "PENDING",
    codeEnc: "encrypted:517309",
    failedEntries: 1,
    codeExpiresAt: future,
    match: {
      id: ids.match,
      reference: "PHO-1234",
      status: "VERIFIED",
      foundReport: { title: "A black phone", category: { name: "Phone" } },
    },
    ...overrides,
  };
}

function completionMatch() {
  return {
    id: ids.match,
    lostReportId: ids.lostReport,
    foundReportId: ids.foundReport,
    lostReport: { reporterId: ids.owner },
    foundReport: { reporterId: ids.finder },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation((callback) => callback(tx));
  tx.handover.create.mockResolvedValue({ id: ids.handover });
  tx.handover.updateMany.mockResolvedValue({ count: 1 });
  tx.match.updateMany.mockResolvedValue({ count: 1 });
  tx.report.updateMany.mockResolvedValue({ count: 1 });
  tx.match.findMany.mockResolvedValue([]);
  tx.match.count.mockResolvedValue(0);
  tx.notification.createMany.mockResolvedValue({ count: 2 });
  encryptCode.mockImplementation((code: string) => `encrypted:${code}`);
  decryptCode.mockImplementation((stored: string) =>
    stored.replace("encrypted:", ""),
  );
});

describe("createHandover", () => {
  it("creates a pending handover with an encrypted six-digit code and 24-hour expiry", async () => {
    await createHandover(
      tx as unknown as Prisma.TransactionClient,
      ids.match,
      now,
    );

    const [call] = tx.handover.create.mock.calls[0] ?? [];
    expect(call.data).toMatchObject({
      matchId: ids.match,
      status: "PENDING",
      failedEntries: 0,
      regenerations: 0,
      codeExpiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
    });
    expect(call.data.codeEnc).toMatch(/^encrypted:\d{6}$/);
    expect(call.data.codeEnc).not.toBe(
      call.data.codeEnc.slice("encrypted:".length),
    );
    expect(call.select).toEqual({ id: true });
  });
});

describe("handover maintenance helpers", () => {
  it("backfills only verified matches without a handover", async () => {
    db.match.findMany.mockResolvedValue([{ id: "legacy-verified-match" }]);

    const created = await backfillVerifiedHandovers(now);

    expect(created).toBe(1);
    expect(db.match.findMany).toHaveBeenCalledWith({
      where: { status: "VERIFIED", handover: null },
      select: { id: true },
    });
    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(tx.handover.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          matchId: "legacy-verified-match",
          status: "PENDING",
        }),
      }),
    );
  });

  it("is idempotent when no verified matches are missing handovers", async () => {
    db.match.findMany.mockResolvedValue([]);

    await expect(backfillVerifiedHandovers(now)).resolves.toBe(0);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("deletes the match handover inside the supplied transaction", async () => {
    await deleteHandoverForReset(
      tx as unknown as Prisma.TransactionClient,
      ids.match,
    );
    expect(tx.handover.deleteMany).toHaveBeenCalledWith({
      where: { matchId: ids.match },
    });
  });
});

describe("getHandoverForParty", () => {
  it("returns the decrypted code and private details only to the owner in ownerCode state", async () => {
    db.match.findFirst.mockResolvedValue(partyRecord());
    db.handover.findUnique.mockResolvedValue(ownerHandover());

    const result = await getHandoverForParty(ids.owner, ids.match);

    expect(result).toMatchObject({
      role: "owner",
      screenState: "ownerCode",
      handover: { code: "517309", regenerations: 0 },
      foundReport: {
        description: "A private description",
        identifiers: "Private serial",
        photos: [{ id: "photo-1" }],
      },
    });
    expect(decryptCode).toHaveBeenCalledWith("encrypted:517309");
  });

  it("never selects or returns a code or owner identity in the finder view", async () => {
    db.match.findFirst.mockResolvedValue(partyRecord());
    db.handover.findUnique.mockResolvedValue(finderHandover());

    const result = await getHandoverForParty(ids.finder, ids.match);
    const response = JSON.stringify(result);
    const select = db.handover.findUnique.mock.calls[0]?.[0].select;

    expect(result).toMatchObject({
      role: "finder",
      screenState: "finderEntry",
    });
    expect(result).toHaveProperty("triesLeft", 4);
    expect(select).not.toHaveProperty("codeEnc");
    expect(response).not.toContain("517309");
    expect(response).not.toContain("encrypted:");
    expect(response).not.toContain(ids.owner);
    expect(response).not.toContain("lostReport");
    expect(decryptCode).not.toHaveBeenCalled();
  });

  it.each([
    ["locked", ownerHandover({ failedEntries: 5 }), "ownerLocked"],
    ["expired", ownerHandover({ status: "EXPIRED" }), "ownerExpired"],
    ["completed", ownerHandover({ status: "COMPLETED" }), "completed"],
  ])("hides the code when the handover is %s", async (_case, record, state) => {
    db.match.findFirst.mockResolvedValue(partyRecord());
    db.handover.findUnique.mockResolvedValue(record);

    const result = await getHandoverForParty(ids.owner, ids.match);

    expect(result).toMatchObject({
      screenState: state,
      handover: { code: null },
    });
    expect(decryptCode).not.toHaveBeenCalled();
  });

  it("lazily expires a pending handover when read past its expiry", async () => {
    const past = new Date(Date.now() - 1);
    db.match.findFirst.mockResolvedValue(partyRecord());
    db.handover.findUnique.mockResolvedValue(
      ownerHandover({ codeExpiresAt: past }),
    );

    const result = await getHandoverForParty(ids.owner, ids.match);

    expect(result.screenState).toBe("ownerExpired");
    expect(db.handover.updateMany).toHaveBeenCalledWith({
      where: {
        id: ids.handover,
        status: "PENDING",
        codeExpiresAt: { lte: expect.any(Date) },
      },
      data: { status: "EXPIRED" },
    });
    expect(decryptCode).not.toHaveBeenCalled();
  });

  it.each(["another user", "signed out"])(
    "returns not-found for %s",
    async (userId) => {
      db.match.findFirst.mockResolvedValue(null);
      await expect(
        getHandoverForParty(userId, ids.match),
      ).rejects.toBeInstanceOf(NotFound);
      expect(db.handover.findUnique).not.toHaveBeenCalled();
    },
  );
});

describe("enterCode", () => {
  function readyEntry(failedEntries = 0) {
    tx.match.findFirst.mockResolvedValue(completionMatch());
    tx.handover.findUnique
      .mockResolvedValueOnce({
        id: ids.handover,
        status: "PENDING",
        codeExpiresAt: future,
        failedEntries,
      })
      .mockResolvedValueOnce({
        codeEnc: "encrypted:517309",
        failedEntries: failedEntries + 1,
      });
  }

  it("rejects malformed codes without opening a transaction or counting a try", async () => {
    await expect(
      enterCode(ids.finder, ids.match, "12-345"),
    ).rejects.toBeInstanceOf(ValidationFailed);
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(tx.handover.updateMany).not.toHaveBeenCalled();
  });

  it("counts a wrong code and returns the remaining tries", async () => {
    readyEntry();
    const result = await enterCode(ids.finder, ids.match, "000000", now);
    expect(result).toEqual({ state: "wrongCode", triesLeft: 4 });
    expect(tx.handover.updateMany).toHaveBeenCalledWith({
      where: {
        id: ids.handover,
        status: "PENDING",
        failedEntries: { lt: 5 },
        codeExpiresAt: { gt: now },
      },
      data: { failedEntries: { increment: 1 } },
    });
  });

  it("locks on the fifth wrong code", async () => {
    readyEntry(4);
    const result = await enterCode(ids.finder, ids.match, "000000", now);
    expect(result).toEqual({ state: "locked", triesLeft: 0 });
  });

  it("never counts more than five concurrent wrong entries", async () => {
    let failures = 0;
    tx.match.findFirst.mockResolvedValue(completionMatch());
    tx.handover.findUnique.mockImplementation(async () => ({
      id: ids.handover,
      status: "PENDING",
      codeExpiresAt: future,
      failedEntries: failures,
      codeEnc: "encrypted:517309",
    }));
    tx.handover.updateMany.mockImplementation(async ({ where }) => {
      if (where.failedEntries.lt <= failures) return { count: 0 };
      failures += 1;
      return { count: 1 };
    });

    const results = await Promise.all(
      Array.from({ length: 6 }, () =>
        enterCode(ids.finder, ids.match, "000000", now),
      ),
    );

    expect(failures).toBe(5);
    expect(
      results.filter((result) => result.state === "locked").length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("completes the handover, closes both reports, expires suggestions, and notifies both people", async () => {
    readyEntry();
    tx.match.findMany.mockResolvedValue([
      { id: "other-match", lostReportId: "other-lost" },
    ]);
    const result = await enterCode(ids.finder, ids.match, "51 7309", now);

    expect(result.state).toBe("completed");
    expect(tx.handover.updateMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { id: ids.handover, status: "PENDING" },
        data: {
          status: "COMPLETED",
          confirmedById: ids.finder,
          completedAt: now,
        },
      }),
    );
    expect(tx.match.updateMany).toHaveBeenCalledWith({
      where: { id: ids.match, status: "VERIFIED" },
      data: { status: "CLOSED", closedAt: now },
    });
    expect(tx.report.updateMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: {
          id: ids.lostReport,
          type: "LOST",
          status: "HANDOVER",
        },
        data: { status: "CLOSED", closedAt: now },
      }),
    );
    expect(tx.report.updateMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: {
          id: ids.foundReport,
          type: "FOUND",
          status: "HANDOVER",
        },
        data: { status: "CLOSED", closedAt: now },
      }),
    );
    expect(tx.match.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["other-match"] }, status: "SUGGESTED" },
      data: { status: "EXPIRED" },
    });
    expect(tx.notification.createMany).toHaveBeenCalledWith({
      data: [ids.owner, ids.finder].map((userId) => ({
        userId,
        matchId: ids.match,
        type: "HANDOVER_COMPLETED",
      })),
    });
  });

  it("does not log a code during entry", async () => {
    readyEntry();
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await enterCode(ids.finder, ids.match, "000000", now);

    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    log.mockRestore();
    warn.mockRestore();
    error.mockRestore();
  });
});

describe("regenerateCode", () => {
  it("resets failed entries and expires the new code in 24 hours", async () => {
    tx.match.findFirst.mockResolvedValue({ id: ids.match });
    tx.handover.findUnique.mockResolvedValue({
      id: ids.handover,
      status: "PENDING",
      regenerations: 1,
    });

    const result = await regenerateCode(ids.owner, ids.match, now);

    expect(result).toMatchObject({
      code: expect.stringMatching(/^\d{6}$/),
      regenerations: 2,
      codeExpiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
    });
    expect(tx.handover.updateMany).toHaveBeenCalledWith({
      where: {
        id: ids.handover,
        status: { not: "COMPLETED" },
        regenerations: { lt: 3 },
      },
      data: {
        status: "PENDING",
        codeEnc: `encrypted:${result.code}`,
        failedEntries: 0,
        codeExpiresAt: result.codeExpiresAt,
        regenerations: { increment: 1 },
      },
    });
  });

  it("enforces the three-code limit with the specified calm message", async () => {
    tx.match.findFirst.mockResolvedValue({ id: ids.match });
    tx.handover.findUnique.mockResolvedValue({
      id: ids.handover,
      status: "EXPIRED",
      regenerations: 3,
    });

    await expect(regenerateCode(ids.owner, ids.match, now)).rejects.toThrow(
      "You have used all new-code requests. Email support@rudisha.app.",
    );
    expect(tx.handover.updateMany).not.toHaveBeenCalled();
    expect(encryptCode).not.toHaveBeenCalled();
  });

  it("refuses an incorrect party and a completed handover", async () => {
    tx.match.findFirst.mockResolvedValueOnce(null);
    await expect(
      regenerateCode("another-user", ids.match, now),
    ).rejects.toBeInstanceOf(NotFound);

    tx.match.findFirst.mockResolvedValueOnce({ id: ids.match });
    tx.handover.findUnique.mockResolvedValueOnce({
      id: ids.handover,
      status: "COMPLETED",
      regenerations: 0,
    });
    await expect(
      regenerateCode(ids.owner, ids.match, now),
    ).rejects.toBeInstanceOf(InvalidState);
  });
});
