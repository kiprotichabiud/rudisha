import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, txMock, recomputeLostStatusMock } = vi.hoisted(() => {
  const tx = {
    match: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
    },
    report: { updateMany: vi.fn() },
    notification: { create: vi.fn(), updateMany: vi.fn() },
  };
  return {
    txMock: tx,
    prismaMock: {
      match: { findFirst: vi.fn(), findMany: vi.fn() },
      $transaction: vi.fn(),
    },
    recomputeLostStatusMock: vi.fn(),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ prisma: prismaMock }));
vi.mock("@/server/services/matching", () => ({
  recomputeLostStatus: recomputeLostStatusMock,
}));

import {
  claimMatch,
  dismissMatch,
  getMatchForOwner,
  InvalidState,
  listMatchesForOwner,
  markMatchSeen,
  NotFound,
} from "./matches";

const ids = {
  user: "owner-1",
  finder: "finder-1",
  match: "match-1",
  lostReport: "lost-1",
  foundReport: "found-1",
};
const now = new Date("2026-12-04T12:00:00.000Z");

function ownerMatch(overrides: Record<string, unknown> = {}) {
  return {
    id: ids.match,
    reference: "PHO-1234",
    status: "SUGGESTED",
    score: 92,
    scoreLocation: 30,
    scoreText: 37,
    scoreAttributes: 25,
    breakdown: {
      category: "MATCH",
      area: "MATCH",
      when: "CLOSE",
      description: "MATCH",
      subScores: { time: 9, brand: 6, color: 6, marks: 4 },
    },
    suggestedAt: new Date("2026-12-04T10:00:00.000Z"),
    expiresAt: new Date("2026-12-11T10:00:00.000Z"),
    claimedAt: null,
    lostReport: {
      title: "Black Samsung phone",
      category: { name: "Phone", slug: "phone" },
      area: { name: "Westlands" },
      occurredOn: new Date("2026-12-03T00:00:00.000Z"),
      windowStart: 780,
      windowEnd: 900,
      description: "A crack near the camera",
    },
    foundReport: {
      title: "A black smartphone",
      occurredOn: new Date("2026-12-03T00:00:00.000Z"),
      category: { name: "Phone", slug: "phone" },
      area: { name: "Westlands" },
      description: "PRIVATE FOUND DESCRIPTION",
      brand: "PRIVATE BRAND",
      reporter: { id: ids.finder, email: "finder@example.invalid" },
    },
    ...overrides,
  };
}

function claimContext(overrides: Record<string, unknown> = {}) {
  return {
    id: ids.match,
    status: "SUGGESTED",
    expiresAt: new Date("2026-12-11T10:00:00.000Z"),
    claimedAt: null,
    lostReportId: ids.lostReport,
    foundReportId: ids.foundReport,
    foundReport: { reporterId: ids.finder },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation(
    async (callback: (tx: typeof txMock) => unknown) => callback(txMock),
  );
  prismaMock.match.findFirst.mockResolvedValue(ownerMatch());
  prismaMock.match.findMany.mockResolvedValue([]);
  txMock.match.findFirst.mockResolvedValue(claimContext());
  txMock.match.updateMany.mockResolvedValue({ count: 1 });
  txMock.report.updateMany.mockResolvedValue({ count: 1 });
  txMock.notification.create.mockResolvedValue({ id: "notification-1" });
  txMock.notification.updateMany.mockResolvedValue({ count: 1 });
  recomputeLostStatusMock.mockResolvedValue(undefined);
});

describe("owner-safe match reads", () => {
  it("returns only the match, owner's report, public found fields, and verdicts", async () => {
    prismaMock.match.findFirst.mockResolvedValue(ownerMatch());

    const result = await getMatchForOwner(ids.user, ids.match);

    expect(prismaMock.match.findFirst).toHaveBeenCalledWith({
      where: { id: ids.match, lostReport: { reporterId: ids.user } },
      select: expect.any(Object),
    });
    expect(result).toMatchObject({
      id: ids.match,
      verdicts: {
        category: "MATCH",
        area: "MATCH",
        when: "CLOSE",
        description: "MATCH",
      },
      lostReport: { description: "A crack near the camera" },
      foundReport: { title: "A black smartphone" },
    });
    expect(result).not.toHaveProperty("breakdown");
    expect(JSON.stringify(result)).not.toContain("PRIVATE FOUND");
    expect(JSON.stringify(result)).not.toContain("PRIVATE BRAND");
    expect(JSON.stringify(result)).not.toContain("finder@example.invalid");
    expect(JSON.stringify(result)).not.toContain(ids.finder);
  });

  it("selects no private found fields, photos, or finder identity", async () => {
    await getMatchForOwner(ids.user, ids.match);
    const selection = prismaMock.match.findFirst.mock.calls[0]?.[0].select;
    const foundSelection = selection.foundReport.select;

    expect(Object.keys(foundSelection)).toEqual([
      "title",
      "occurredOn",
      "category",
      "area",
    ]);
    expect(foundSelection).not.toHaveProperty("description");
    expect(foundSelection).not.toHaveProperty("brand");
    expect(foundSelection).not.toHaveProperty("color");
    expect(foundSelection).not.toHaveProperty("distinguishingMarks");
    expect(foundSelection).not.toHaveProperty("identifiers");
    expect(foundSelection).not.toHaveProperty("photos");
    expect(foundSelection).not.toHaveProperty("reporter");
  });

  it.each(["another owner", "the finder"])(
    "returns not found for %s",
    async () => {
      prismaMock.match.findFirst.mockResolvedValue(null);
      await expect(
        getMatchForOwner("not-owner", ids.match),
      ).rejects.toBeInstanceOf(NotFound);
    },
  );

  it("lists matches scoped through the lost report owner", async () => {
    prismaMock.match.findMany.mockResolvedValue([ownerMatch()]);

    await listMatchesForOwner(ids.user);

    expect(prismaMock.match.findMany).toHaveBeenCalledWith({
      where: { lostReport: { reporterId: ids.user } },
      orderBy: [{ suggestedAt: "desc" }, { score: "desc" }],
      select: expect.any(Object),
    });
  });
});

describe("markMatchSeen", () => {
  it("sets seen and read timestamps for the owner", async () => {
    txMock.match.findFirst.mockResolvedValue({
      id: ids.match,
      ownerSeenAt: null,
    });

    await markMatchSeen(ids.user, ids.match, now);

    expect(txMock.match.updateMany).toHaveBeenCalledWith({
      where: { id: ids.match, ownerSeenAt: null },
      data: { ownerSeenAt: now },
    });
    expect(txMock.notification.updateMany).toHaveBeenCalledWith({
      where: {
        matchId: ids.match,
        userId: ids.user,
        type: "NEW_MATCH",
        readAt: null,
      },
      data: { readAt: now },
    });
  });

  it("is idempotent when already seen and rejects non-owners as not found", async () => {
    txMock.match.findFirst.mockResolvedValue({
      id: ids.match,
      ownerSeenAt: new Date("2026-12-04T11:00:00.000Z"),
    });
    await markMatchSeen(ids.user, ids.match, now);
    expect(txMock.match.updateMany).not.toHaveBeenCalled();

    txMock.match.findFirst.mockResolvedValue(null);
    await expect(
      markMatchSeen("not-owner", ids.match, now),
    ).rejects.toBeInstanceOf(NotFound);
  });
});

describe("claimMatch", () => {
  it("claims atomically, updates both reports, and notifies only the finder", async () => {
    txMock.match.findFirst
      .mockResolvedValueOnce(claimContext())
      .mockResolvedValueOnce(
        ownerMatch({ status: "VERIFYING", claimedAt: now }),
      );

    const result = await claimMatch(ids.user, ids.match, now);

    expect(prismaMock.$transaction).toHaveBeenCalledOnce();
    expect(txMock.match.updateMany).toHaveBeenCalledWith({
      where: {
        id: ids.match,
        status: "SUGGESTED",
        expiresAt: { gt: now },
        lostReport: { reporterId: ids.user },
      },
      data: { status: "VERIFYING", claimedAt: now },
    });
    expect(txMock.report.updateMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({ id: ids.lostReport }),
        data: { status: "VERIFYING" },
      }),
    );
    expect(txMock.report.updateMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({ id: ids.foundReport }),
        data: { status: "VERIFYING" },
      }),
    );
    expect(txMock.notification.create).toHaveBeenCalledWith({
      data: {
        userId: ids.finder,
        type: "VERIFICATION_REQUESTED",
        matchId: ids.match,
      },
    });
    expect(result.status).toBe("VERIFYING");
  });

  it("returns the current state for a repeated claim by the same owner", async () => {
    txMock.match.findFirst
      .mockResolvedValueOnce(
        claimContext({ status: "VERIFYING", claimedAt: now }),
      )
      .mockResolvedValueOnce(
        ownerMatch({ status: "VERIFYING", claimedAt: now }),
      );

    const result = await claimMatch(ids.user, ids.match, now);

    expect(result.status).toBe("VERIFYING");
    expect(txMock.match.updateMany).not.toHaveBeenCalled();
    expect(txMock.notification.create).not.toHaveBeenCalled();
  });

  it("rejects an expired suggestion", async () => {
    txMock.match.findFirst.mockResolvedValueOnce(
      claimContext({ expiresAt: new Date(now.getTime() - 1) }),
    );

    await expect(claimMatch(ids.user, ids.match, now)).rejects.toMatchObject({
      constructor: InvalidState,
      message: "This match suggestion has expired.",
    });
    expect(txMock.match.updateMany).not.toHaveBeenCalled();
  });

  it("returns the calm conflict when another owner is verifying the found item", async () => {
    txMock.match.updateMany.mockRejectedValueOnce({ code: "P2002" });
    prismaMock.match.findFirst
      .mockResolvedValueOnce(claimContext())
      .mockResolvedValueOnce({ id: "other-match" });

    await expect(claimMatch(ids.user, ids.match, now)).rejects.toMatchObject({
      constructor: InvalidState,
      message:
        "Someone else is already verifying this item. We will tell you if it becomes available again.",
    });
  });
});

describe("dismissMatch", () => {
  it("dismisses permanently, marks its notification read, and recomputes report status", async () => {
    txMock.match.findFirst.mockResolvedValueOnce({
      id: ids.match,
      status: "SUGGESTED",
      lostReportId: ids.lostReport,
    });

    await dismissMatch(ids.user, ids.match, now);

    expect(txMock.match.updateMany).toHaveBeenCalledWith({
      where: {
        id: ids.match,
        status: "SUGGESTED",
        lostReport: { reporterId: ids.user },
      },
      data: { status: "DISMISSED", dismissedAt: now },
    });
    expect(txMock.notification.updateMany).toHaveBeenCalledWith({
      where: {
        matchId: ids.match,
        userId: ids.user,
        type: "NEW_MATCH",
        readAt: null,
      },
      data: { readAt: now },
    });
    expect(recomputeLostStatusMock).toHaveBeenCalledWith(ids.lostReport, now);
  });

  it("returns not found for non-owners and rejects an already dismissed match", async () => {
    txMock.match.findFirst.mockResolvedValueOnce(null);
    await expect(
      dismissMatch("not-owner", ids.match, now),
    ).rejects.toBeInstanceOf(NotFound);

    txMock.match.findFirst.mockResolvedValueOnce({
      id: ids.match,
      status: "DISMISSED",
      lostReportId: ids.lostReport,
    });
    await expect(dismissMatch(ids.user, ids.match, now)).rejects.toBeInstanceOf(
      InvalidState,
    );
  });
});
