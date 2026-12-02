import { beforeEach, describe, expect, it, vi } from "vitest";

const { report } = vi.hoisted(() => ({
  report: { findMany: vi.fn() },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ prisma: { report } }));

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
};

beforeEach(() => {
  vi.clearAllMocks();
  report.findMany.mockResolvedValue([]);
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
});
