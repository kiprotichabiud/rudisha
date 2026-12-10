import { beforeEach, describe, expect, it, vi } from "vitest";

const { report, match, notification } = vi.hoisted(() => ({
  report: { findMany: vi.fn() },
  match: { findMany: vi.fn() },
  notification: { count: vi.fn(), findMany: vi.fn() },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({
  prisma: { report, match, notification },
}));

import { getDashboardData } from "./dashboard";

const userId = "user-1";
const baseReport = {
  id: "report-1",
  type: "LOST" as const,
  status: "DRAFT" as const,
  title: null,
  occurredOn: null,
  submittedAt: null,
  createdAt: new Date("2026-12-01T08:00:00.000Z"),
  updatedAt: new Date("2026-12-01T08:00:00.000Z"),
  area: null,
  category: null,
  lostMatches: [],
  foundMatches: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  report.findMany.mockResolvedValue([]);
  match.findMany.mockResolvedValue([]);
  notification.count.mockResolvedValue(0);
  notification.findMany.mockResolvedValue([]);
});

describe("getDashboardData", () => {
  it("filters by the signed-in app user, excludes closed-out reports, and selects only dashboard fields", async () => {
    await getDashboardData(userId);

    expect(report.findMany).toHaveBeenCalledTimes(1);
    expect(report.findMany).toHaveBeenCalledWith({
      where: {
        reporterId: userId,
        status: { notIn: ["CANCELLED", "EXPIRED"] },
      },
      orderBy: { updatedAt: "desc" },
      take: 20,
      select: {
        id: true,
        type: true,
        status: true,
        title: true,
        occurredOn: true,
        submittedAt: true,
        createdAt: true,
        updatedAt: true,
        area: { select: { name: true } },
        category: { select: { name: true, slug: true } },
        lostMatches: {
          where: {
            OR: [
              {
                status: "SUGGESTED",
                expiresAt: { gt: expect.any(Date) },
              },
              { status: { in: ["VERIFIED", "CLOSED"] } },
            ],
          },
          orderBy: { suggestedAt: "desc" },
          take: 1,
          select: { id: true },
        },
        foundMatches: {
          where: { status: { in: ["VERIFYING", "VERIFIED", "CLOSED"] } },
          orderBy: { claimedAt: "desc" },
          take: 1,
          select: { id: true },
        },
      },
    });
  });

  it("returns safe fallbacks for an incomplete draft", async () => {
    report.findMany.mockResolvedValue([baseReport]);

    const data = await getDashboardData(userId);

    expect(data.cases[0]).toMatchObject({
      id: baseReport.id,
      title: "Untitled draft",
      area: { name: "NO AREA YET" },
      category: null,
    });
  });

  it("returns empty collections and zero counts when the user has no reports", async () => {
    const data = await getDashboardData(userId);

    expect(data).toEqual({
      cases: [],
      tabCounts: { all: 0, lost: 0, found: 0 },
      activity: [],
      alert: null,
      unreadMatches: 0,
    });
  });

  it("limits the result to twenty and derives counts and activity from returned reports", async () => {
    const submitted = {
      ...baseReport,
      id: "report-submitted",
      type: "FOUND" as const,
      status: "OPEN" as const,
      title: "Keys",
      submittedAt: new Date(),
      area: { name: "Westlands" },
      category: { name: "Keys", slug: "keys" },
    };
    report.findMany.mockResolvedValue([baseReport, submitted]);

    const data = await getDashboardData(userId);

    expect(data.cases).toHaveLength(2);
    expect(data.tabCounts).toEqual({ all: 2, lost: 1, found: 1 });
    expect(data.activity).toMatchObject([
      { id: submitted.id, text: "You posted a found item: Keys.", isNew: true },
    ]);
    expect(data.alert).toBeNull();
    expect(data.unreadMatches).toBe(0);
    expect(report.findMany.mock.calls[0]?.[0]).toMatchObject({ take: 20 });
  });

  it("returns the newest owner match, unread count, and a privacy-limited alert", async () => {
    const suggestedAt = new Date("2026-12-03T08:00:00.000Z");
    const foundDate = new Date("2026-12-02T00:00:00.000Z");
    report.findMany.mockResolvedValue([
      {
        ...baseReport,
        status: "MATCHED",
        title: "Black phone",
        lostMatches: [{ id: "match-1" }],
      },
    ]);
    match.findMany.mockImplementation(async ({ where }) =>
      where.status === "SUGGESTED"
        ? [
            {
              id: "match-1",
              score: 71,
              suggestedAt,
              ownerSeenAt: null,
              lostReport: { title: "Black phone" },
              foundReport: {
                occurredOn: foundDate,
                area: { name: "Westlands" },
              },
            },
          ]
        : [],
    );
    notification.count.mockResolvedValue(1);

    const data = await getDashboardData(userId);

    expect(data.cases[0]?.match).toEqual({ id: "match-1" });
    expect(data.alert).toEqual({
      kind: "suggestedMatch",
      matchId: "match-1",
      view: "owner",
      score: 71,
      itemTitle: "Black phone",
      areaName: "Westlands",
      foundDate,
    });
    expect(data.unreadMatches).toBe(1);
    expect(data.activity[0]).toMatchObject({
      id: "match:match-1",
      text: "71% match for your Black phone. Review it now.",
      isNew: true,
    });

    const matchQuery = match.findMany.mock.calls[0]?.[0];
    expect(matchQuery).toMatchObject({
      where: {
        status: "SUGGESTED",
        lostReport: { reporterId: userId },
      },
      select: {
        lostReport: { select: { title: true } },
        foundReport: {
          select: {
            occurredOn: true,
            area: { select: { name: true } },
          },
        },
      },
    });
    expect(matchQuery?.select.foundReport.select).toEqual({
      occurredOn: true,
      area: { select: { name: true } },
    });
    expect(notification.count).toHaveBeenCalledWith({
      where: { userId, type: "NEW_MATCH", readAt: null },
    });
  });

  it.each([
    ["LOST", "owner"],
    ["FOUND", "finder"],
  ] as const)("shows the %s party a handover alert", async (type, view) => {
    report.findMany.mockResolvedValue([
      {
        ...baseReport,
        id: `${type.toLowerCase()}-handover`,
        type,
        status: "HANDOVER",
        title: "My item",
        lostMatches: type === "LOST" ? [{ id: "handover-match" }] : [],
        foundMatches: type === "FOUND" ? [{ id: "handover-match" }] : [],
      },
    ]);

    const data = await getDashboardData(userId);

    expect(data.cases[0]).toMatchObject({
      status: "HANDOVER",
      match: { id: "handover-match" },
    });
    expect(data.alert).toEqual({
      kind: "handover",
      matchId: "handover-match",
      view,
    });
  });

  it("keeps completed owner and finder reports linked to their closed matches", async () => {
    report.findMany.mockResolvedValue([
      {
        ...baseReport,
        id: "lost-closed",
        type: "LOST",
        status: "CLOSED",
        title: "Lost phone",
        lostMatches: [{ id: "closed-match" }],
      },
      {
        ...baseReport,
        id: "found-closed",
        type: "FOUND",
        status: "CLOSED",
        title: "Found phone",
        foundMatches: [{ id: "closed-match" }],
      },
    ]);

    const data = await getDashboardData(userId);

    expect(
      data.cases.map(({ id, status, match }) => ({ id, status, match })),
    ).toEqual([
      {
        id: "lost-closed",
        status: "CLOSED",
        match: { id: "closed-match" },
      },
      {
        id: "found-closed",
        status: "CLOSED",
        match: { id: "closed-match" },
      },
    ]);
    expect(data.cases.every((item) => item.status === "CLOSED")).toBe(true);
  });

  it("keeps the suggested-match alert ahead of the handover alert", async () => {
    report.findMany.mockResolvedValue([
      {
        ...baseReport,
        status: "HANDOVER",
        title: "Black phone",
        lostMatches: [{ id: "handover-match" }],
      },
    ]);
    match.findMany.mockImplementation(async ({ where }) =>
      where.status === "SUGGESTED"
        ? [
            {
              id: "suggested-match",
              score: 71,
              suggestedAt: new Date("2026-12-03T08:00:00.000Z"),
              ownerSeenAt: null,
              lostReport: { title: "Black phone" },
              foundReport: {
                occurredOn: new Date("2026-12-02T00:00:00.000Z"),
                area: { name: "Westlands" },
              },
            },
          ]
        : [],
    );

    const data = await getDashboardData(userId);

    expect(data.alert).toMatchObject({
      kind: "suggestedMatch",
      matchId: "suggested-match",
    });
  });

  it.each([
    ["owner", "user-1", "Lost phone"],
    ["finder", "finder-1", "Found phone"],
  ] as const)(
    "uses the %s party's report title for HANDOVER_COMPLETED activity",
    async (_role, recipientId, title) => {
      notification.findMany.mockResolvedValue([
        {
          id: "handover-notification",
          matchId: "handover-match",
          type: "HANDOVER_COMPLETED",
          createdAt: new Date("2026-12-04T09:00:00.000Z"),
          readAt: null,
          match: {
            lostReport: { title: "Lost phone", reporterId: "user-1" },
            foundReport: { title: "Found phone", reporterId: "finder-1" },
          },
        },
      ]);

      const data = await getDashboardData(recipientId);

      expect(data.activity[0]).toMatchObject({
        id: "verification:handover-notification",
        text: `Handover complete for ${title}.`,
        isNew: true,
      });
      expect(notification.findMany.mock.calls[0]?.[0].where.type.in).toContain(
        "HANDOVER_COMPLETED",
      );
    },
  );

  it("adds the claimed match to the finder's found case and activity feed", async () => {
    const claimedAt = new Date("2026-12-04T08:00:00.000Z");
    const foundReport = {
      ...baseReport,
      id: "found-report-1",
      type: "FOUND" as const,
      status: "VERIFYING" as const,
      title: "Black Samsung phone",
      foundMatches: [{ id: "match-claimed" }],
    };
    report.findMany.mockResolvedValue([foundReport]);
    notification.findMany.mockResolvedValue([
      {
        id: "notification-1",
        matchId: "match-claimed",
        type: "VERIFICATION_REQUESTED",
        createdAt: claimedAt,
        readAt: null,
        match: {
          lostReport: { title: "Lost phone" },
          foundReport: { title: "Black Samsung phone" },
        },
      },
      {
        id: "notification-2",
        matchId: "match-claimed",
        type: "ANSWERS_SUBMITTED",
        createdAt: new Date("2026-12-04T09:00:00.000Z"),
        readAt: null,
        match: {
          lostReport: { title: "Lost phone" },
          foundReport: { title: "Black Samsung phone" },
        },
      },
    ]);

    const data = await getDashboardData(userId);

    expect(data.cases[0]).toMatchObject({
      id: foundReport.id,
      type: "FOUND",
      status: "VERIFYING",
      match: { id: "match-claimed" },
    });
    expect(data.activity[0]).toMatchObject({
      href: "/matches/match-claimed/review",
      id: "verification:notification-2",
      occurredAt: new Date("2026-12-04T09:00:00.000Z"),
      text: "An owner answered your questions for Black Samsung phone. Review them now.",
      isNew: true,
    });
    expect(data.activity[1]?.text).toBe(
      "An owner has claimed Black Samsung phone.",
    );
    expect(report.findMany.mock.calls[0]?.[0].select.foundMatches).toEqual({
      where: { status: { in: ["VERIFYING", "VERIFIED", "CLOSED"] } },
      orderBy: { claimedAt: "desc" },
      take: 1,
      select: { id: true },
    });
    expect(notification.findMany).toHaveBeenCalledWith({
      where: {
        userId,
        type: {
          in: [
            "VERIFICATION_REQUESTED",
            "ANSWERS_SUBMITTED",
            "ANSWERS_APPROVED",
            "ANSWERS_REJECTED",
            "HANDOVER_COMPLETED",
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        matchId: true,
        type: true,
        createdAt: true,
        readAt: true,
        match: {
          select: {
            lostReport: { select: { title: true, reporterId: true } },
            foundReport: { select: { title: true, reporterId: true } },
          },
        },
      },
    });
  });

  it("gives the owner the claimed match with its attempt state on a verifying lost report", async () => {
    const lostReport = {
      ...baseReport,
      id: "lost-1",
      type: "LOST" as const,
      status: "VERIFYING" as const,
      title: "Lost phone",
    };
    report.findMany.mockResolvedValue([lostReport]);
    match.findMany.mockImplementation(async ({ where }) =>
      where.status === "VERIFYING"
        ? [
            {
              id: "match-owner",
              lostReportId: "lost-1",
              verificationAttempts: [{ status: "PENDING" }],
              _count: { verificationAttempts: 2 },
            },
          ]
        : [],
    );

    const data = await getDashboardData(userId);

    expect(data.cases[0]?.match).toEqual({
      id: "match-owner",
      verification: { attemptsUsed: 2, pendingAttempt: true },
    });
    expect(match.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: "VERIFYING", lostReport: { reporterId: userId } },
      }),
    );
  });

  it("scopes match and unread queries to the requested owner", async () => {
    await getDashboardData("owner-a");
    await getDashboardData("owner-b");

    // Each load runs the suggested-match and claimed-match queries, both owner-scoped.
    expect(
      match.findMany.mock.calls.map(([query]) => query.where.lostReport),
    ).toEqual([
      { reporterId: "owner-a" },
      { reporterId: "owner-a" },
      { reporterId: "owner-b" },
      { reporterId: "owner-b" },
    ]);
    expect(
      notification.count.mock.calls.map(([query]) => query.where.userId),
    ).toEqual(["owner-a", "owner-b"]);
    expect(
      notification.findMany.mock.calls.map(([query]) => query.where.userId),
    ).toEqual(["owner-a", "owner-b"]);
  });
});
