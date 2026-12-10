import { describe, expect, it } from "vitest";

import {
  activityFromReports,
  caseDateLabel,
  caseStatus,
  dashboardDateTime,
  greeting,
  sortCases,
  savedTimeLabel,
  tabCounts,
  thumbnail,
  type DashboardReport,
  type DashboardReportStatus,
} from "./index";

const nairobiTime = (date: string, time = "12:00") =>
  new Date(`${date}T${time}:00+03:00`);

describe("greeting", () => {
  it.each([
    ["2026-12-02", "04:59", "Good evening"],
    ["2026-12-02", "05:00", "Good morning"],
    ["2026-12-02", "11:59", "Good morning"],
    ["2026-12-02", "12:00", "Good afternoon"],
    ["2026-12-02", "16:59", "Good afternoon"],
    ["2026-12-02", "17:00", "Good evening"],
    ["2026-12-02", "00:00", "Good evening"],
  ])("uses Nairobi time at %s %s", (date, time, expected) => {
    expect(greeting(nairobiTime(date, time))).toBe(expected);
  });

  it("includes a trimmed first name when present", () => {
    expect(greeting(nairobiTime("2026-12-02", "15:10"), " Amina ")).toBe(
      "Good afternoon, Amina",
    );
  });

  it("returns the greeting alone when there is no name", () => {
    expect(greeting(nairobiTime("2026-12-02", "15:10"), "  ")).toBe(
      "Good afternoon",
    );
  });
});

describe("dashboardDateTime", () => {
  it("formats the Nairobi weekday, date and 24-hour time", () => {
    expect(dashboardDateTime(new Date("2026-12-01T21:10:00.000Z"))).toBe(
      "WED 2 DEC · 00:10",
    );
  });
});

describe("case date labels", () => {
  it("formats report dates and saved times in Nairobi", () => {
    const date = new Date("2026-12-01T21:10:00.000Z");
    expect(caseDateLabel(date)).toBe("02 DEC");
    expect(savedTimeLabel(date)).toBe("00:10");
  });
});

describe("caseStatus", () => {
  const report = (
    status: DashboardReport["status"],
    type: DashboardReport["type"] = "LOST",
  ) => ({
    id: "report-1",
    status,
    type,
  });
  const match = { id: "match-1" };

  it.each([
    [
      "DRAFT",
      "LOST",
      null,
      null,
      "DRAFT",
      "neutral",
      "Continue",
      "/reports/report-1/edit",
      false,
    ],
    [
      "OPEN",
      "LOST",
      1,
      "LOST REPORT",
      "WATCHING",
      "neutral",
      "View report",
      "/reports/report-1",
      false,
    ],
    [
      "OPEN",
      "FOUND",
      2,
      "FOUND REPORT",
      "LISTED",
      "neutral",
      "View report",
      "/reports/report-1",
      false,
    ],
    [
      "MATCHED",
      "LOST",
      3,
      "POTENTIAL MATCH",
      "SUGGESTED",
      "highlight",
      "Review match →",
      "/matches/match-1",
      false,
    ],
    [
      "VERIFYING",
      "LOST",
      4,
      "VERIFICATION",
      "VERIFYING",
      "highlight",
      "Continue →",
      "/matches/match-1/verify",
      false,
    ],
    [
      "VERIFYING",
      "FOUND",
      4,
      "VERIFICATION",
      "VERIFYING",
      "highlight",
      "Review answers →",
      "/matches/match-1/review",
      false,
    ],
    [
      "HANDOVER",
      "LOST",
      5,
      "HANDOVER",
      "HANDOVER",
      "dark",
      "Show code →",
      "/matches/match-1/handover",
      false,
    ],
    [
      "HANDOVER",
      "FOUND",
      5,
      "HANDOVER",
      "HANDOVER",
      "dark",
      "Enter code →",
      "/matches/match-1/handover",
      false,
    ],
    [
      "CLOSED",
      "LOST",
      6,
      "CLOSED",
      "RETURNED",
      "success",
      "View summary",
      "/matches/match-1/closed",
      false,
    ],
    ["CANCELLED", "LOST", null, null, "", "neutral", null, null, true],
    ["EXPIRED", "FOUND", null, null, "", "neutral", null, null, true],
  ] as const)(
    "maps %s %s",
    (
      status,
      type,
      stage,
      stageName,
      chip,
      variant,
      buttonLabel,
      href,
      hidden,
    ) => {
      const result = caseStatus(report(status, type), match);
      expect(result).toMatchObject({
        stage,
        stageName,
        chip,
        variant,
        buttonLabel,
        href,
        hidden,
      });
    },
  );

  it("leaves a match link empty until a match context is provided", () => {
    expect(caseStatus(report("MATCHED")).href).toBeNull();
  });

  it("keeps drafts actionable without requiring title or area data", () => {
    expect(caseStatus(report("DRAFT"))).toMatchObject({
      chip: "DRAFT",
      stage: null,
      buttonLabel: "Continue",
      href: "/reports/report-1/edit",
    });
  });

  it("keeps the closed-case summary unavailable until closure is enabled", () => {
    expect(caseStatus(report("CLOSED"), match)).toMatchObject({
      stage: 6,
      stageName: "CLOSED",
      chip: "RETURNED",
      buttonLabel: "View summary",
      href: "/matches/match-1/closed",
      buttonDisabled: true,
    });
  });
});

describe("thumbnail", () => {
  it.each([
    [{ name: "Phone", slug: "phone" }, "Ph", "bg-accent"],
    [{ name: "Scarf", slug: "clothing" }, "Sc", "bg-secondary"],
    [{ name: "Keys", slug: "keys" }, "Ke", "bg-mint"],
    [{ name: "Other", slug: "other" }, "Ot", "bg-rose"],
  ])(
    "uses stable category initials and background",
    (category, initials, background) => {
      expect(thumbnail(category)).toEqual({ initials, background });
      expect(thumbnail(category)).toEqual(thumbnail(category));
    },
  );

  it("uses the dash and default background when there is no category", () => {
    expect(thumbnail(null)).toEqual({
      initials: "—",
      background: "bg-secondary",
    });
  });

  it("uses the default background for an unlisted category", () => {
    expect(thumbnail({ name: "Camera", slug: "camera" })).toEqual({
      initials: "Ca",
      background: "bg-secondary",
    });
  });
});

describe("activityFromReports", () => {
  const now = nairobiTime("2026-11-15", "12:00");
  const reports = [
    {
      id: "old",
      type: "LOST",
      title: "Old item",
      submittedAt: nairobiTime("2026-11-14", "10:00"),
    },
    {
      id: "newest",
      type: "FOUND",
      title: "Keys",
      submittedAt: nairobiTime("2026-11-15", "11:30"),
    },
    {
      id: "yesterday",
      type: "LOST",
      title: "Scarf",
      submittedAt: nairobiTime("2026-11-14", "23:00"),
    },
    {
      id: "six",
      type: "FOUND",
      title: "Bag",
      submittedAt: nairobiTime("2026-11-14", "09:00"),
    },
    {
      id: "five",
      type: "LOST",
      title: "Card",
      submittedAt: nairobiTime("2026-11-14", "08:00"),
    },
    {
      id: "four",
      type: "FOUND",
      title: "Coat",
      submittedAt: nairobiTime("2026-11-14", "07:00"),
    },
    {
      id: "three",
      type: "LOST",
      title: "Bottle",
      submittedAt: nairobiTime("2026-11-14", "06:00"),
    },
    {
      id: "oldest",
      type: "FOUND",
      title: "Umbrella",
      submittedAt: nairobiTime("2026-11-13", "17:00"),
    },
  ] satisfies Parameters<typeof activityFromReports>[0][number][];

  it("creates event copy, sorts newest first and caps the feed at six", () => {
    const activity = activityFromReports(reports, now);
    expect(activity).toHaveLength(6);
    expect(activity.map(({ id }) => id)).toEqual([
      "newest",
      "yesterday",
      "old",
      "six",
      "five",
      "four",
    ]);
    expect(activity[0]).toMatchObject({
      timeLabel: "11:30",
      text: "You posted a found item: Keys.",
      isNew: true,
    });
    expect(activity[1]).toMatchObject({
      timeLabel: "YESTERDAY",
      text: "You filed a lost report: Scarf.",
      isNew: true,
    });
    expect(activity[2]).toMatchObject({
      timeLabel: "YESTERDAY",
      text: "You filed a lost report: Old item.",
      isNew: false,
    });
  });

  it("does not create events for drafts without a submitted time or title", () => {
    expect(
      activityFromReports(
        [
          { id: "draft", type: "LOST", title: null, submittedAt: null },
          { id: "untitled", type: "FOUND", title: " ", submittedAt: now },
        ],
        now,
      ),
    ).toEqual([]);
  });

  it("adds match activity with new state tied to whether the owner has opened it", () => {
    const activity = activityFromReports([], now, [
      {
        id: "match-new",
        score: 71,
        itemTitle: "phone",
        suggestedAt: nairobiTime("2026-11-15", "11:45"),
        ownerSeenAt: null,
      },
      {
        id: "match-seen",
        score: 83,
        itemTitle: "bag",
        suggestedAt: nairobiTime("2026-11-15", "11:30"),
        ownerSeenAt: nairobiTime("2026-11-15", "11:35"),
      },
    ]);

    expect(activity).toEqual([
      {
        id: "match:match-new",
        occurredAt: nairobiTime("2026-11-15", "11:45"),
        timeLabel: "11:45",
        text: "71% match for your phone. Review it now.",
        isNew: true,
      },
      {
        id: "match:match-seen",
        occurredAt: nairobiTime("2026-11-15", "11:30"),
        timeLabel: "11:30",
        text: "83% match for your bag. Review it now.",
        isNew: false,
      },
    ]);
  });

  it("adds finder activity for a verification request using the found title", () => {
    const activity = activityFromReports(
      [],
      now,
      [],
      [
        {
          id: "notification-1",
          type: "VERIFICATION_REQUESTED",
          matchId: null,
          itemTitle: "Black phone",
          createdAt: nairobiTime("2026-11-15", "11:50"),
          readAt: null,
        },
      ],
    );

    expect(activity).toEqual([
      {
        id: "verification:notification-1",
        occurredAt: nairobiTime("2026-11-15", "11:50"),
        timeLabel: "11:50",
        text: "An owner has claimed Black phone.",
        isNew: true,
      },
    ]);
  });

  it.each([
    ["VERIFICATION_REQUESTED", "An owner has claimed Black phone."],
    [
      "ANSWERS_SUBMITTED",
      "An owner answered your questions for Black phone. Review them now.",
    ],
    ["ANSWERS_APPROVED", "Approved! Black phone is ready for handover."],
    ["ANSWERS_REJECTED", "Your answers for Black phone weren't a match."],
    ["HANDOVER_COMPLETED", "Handover complete for Black phone."],
  ] as const)("writes the %s activity text", (type, text) => {
    const [activity] = activityFromReports(
      [],
      now,
      [],
      [
        {
          id: "notification-2",
          type,
          matchId: type === "ANSWERS_SUBMITTED" ? "match-2" : null,
          itemTitle: "Black phone",
          createdAt: nairobiTime("2026-11-15", "11:50"),
          readAt: nairobiTime("2026-11-15", "11:51"),
        },
      ],
    );

    expect(activity).toMatchObject({ text, isNew: false });
    expect(activity?.href).toBe(
      type === "ANSWERS_SUBMITTED" ? "/matches/match-2/review" : undefined,
    );
  });
});

describe("caseStatus verification states", () => {
  const lostVerifying = {
    id: "lost-1",
    type: "LOST" as const,
    status: "VERIFYING" as const,
  };

  it("shows the owner a waiting state with a ghost link while answers are pending", () => {
    expect(
      caseStatus(lostVerifying, {
        id: "match-1",
        verification: { attemptsUsed: 1, pendingAttempt: true },
      }),
    ).toMatchObject({
      stage: 4,
      chip: "WAITING",
      variant: "neutral",
      buttonLabel: "View status",
      buttonVariant: "ghost",
      href: "/matches/match-1/verify",
    });
  });

  it("shows the owner a continue state when attempts are left and nothing is pending", () => {
    expect(
      caseStatus(lostVerifying, {
        id: "match-1",
        verification: { attemptsUsed: 1, pendingAttempt: false },
      }),
    ).toMatchObject({
      chip: "VERIFYING",
      buttonLabel: "Continue →",
      buttonVariant: "dark",
      href: "/matches/match-1/verify",
    });
  });
});

describe("sortCases", () => {
  const day = nairobiTime("2026-12-02");
  const cases: Array<{
    id: string;
    status: DashboardReportStatus;
    createdAt: Date;
  }> = [
    { id: "closed", status: "CLOSED", createdAt: day },
    { id: "open", status: "OPEN", createdAt: day },
    { id: "handover", status: "HANDOVER", createdAt: day },
    { id: "verify", status: "VERIFYING", createdAt: day },
    { id: "match", status: "MATCHED", createdAt: day },
    { id: "draft-old", status: "DRAFT", createdAt: nairobiTime("2026-12-01") },
    {
      id: "draft-new",
      status: "DRAFT",
      createdAt: nairobiTime("2026-12-02", "13:00"),
    },
  ];

  it("orders drafts, urgent action groups, open and closed, newest first within groups", () => {
    expect(sortCases(cases).map(({ id }) => id)).toEqual([
      "draft-new",
      "draft-old",
      "match",
      "verify",
      "handover",
      "open",
      "closed",
    ]);
  });
});

describe("tabCounts", () => {
  it("counts all, lost and found cases including drafts", () => {
    expect(
      tabCounts([{ type: "LOST" }, { type: "FOUND" }, { type: "LOST" }]),
    ).toEqual({ all: 3, lost: 2, found: 1 });
  });

  it("returns zero counts for an empty list", () => {
    expect(tabCounts([])).toEqual({ all: 0, lost: 0, found: 0 });
  });
});
