const NAIROBI_TIME_ZONE = "Africa/Nairobi";

export type DashboardReportType = "LOST" | "FOUND";
export type DashboardReportStatus =
  | "DRAFT"
  | "OPEN"
  | "MATCHED"
  | "VERIFYING"
  | "HANDOVER"
  | "CLOSED"
  | "CANCELLED"
  | "EXPIRED";

export interface DashboardReport {
  id: string;
  type: DashboardReportType;
  status: DashboardReportStatus;
  title?: string | null;
  occurredOn?: Date | null;
  submittedAt?: Date | null;
  createdAt: Date;
  updatedAt?: Date;
  category?: { name: string; slug: string } | null;
  area?: { name: string } | null;
}

export interface DashboardMatchContext {
  id: string;
}

export type DashboardChipVariant = "neutral" | "success" | "highlight" | "dark";

export interface CaseStatus {
  hidden: boolean;
  stage: number | null;
  stageName: string | null;
  chip: string;
  variant: DashboardChipVariant;
  buttonLabel: string | null;
  href: string | null;
}

function dateParts(date: Date, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", {
    ...options,
    timeZone: NAIROBI_TIME_ZONE,
  }).format(date);
}

export function greeting(now: Date, firstName?: string | null): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: NAIROBI_TIME_ZONE,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  const salutation =
    hour >= 5 && hour < 12
      ? "Good morning"
      : hour >= 12 && hour < 17
        ? "Good afternoon"
        : "Good evening";

  return firstName?.trim() ? `${salutation}, ${firstName.trim()}` : salutation;
}

export function dashboardDateTime(now: Date): string {
  const weekday = dateParts(now, { weekday: "short" }).toUpperCase();
  const day = dateParts(now, { day: "numeric" });
  const month = dateParts(now, { month: "short" }).toUpperCase();
  const time = dateParts(now, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  return `${weekday} ${day} ${month} · ${time}`;
}

export function caseDateLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: NAIROBI_TIME_ZONE,
    day: "2-digit",
    month: "short",
  })
    .format(date)
    .toUpperCase();
}

export function savedTimeLabel(date: Date): string {
  return dateParts(date, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

export function caseStatus(
  report: Pick<DashboardReport, "id" | "type" | "status">,
  match?: DashboardMatchContext,
): CaseStatus {
  switch (report.status) {
    case "DRAFT":
      return {
        hidden: false,
        stage: null,
        stageName: null,
        chip: "DRAFT",
        variant: "neutral",
        buttonLabel: "Continue",
        href: `/reports/${report.id}/edit`,
      };
    case "OPEN":
      return {
        hidden: false,
        stage: report.type === "LOST" ? 1 : 2,
        stageName: report.type === "LOST" ? "LOST REPORT" : "FOUND REPORT",
        chip: report.type === "LOST" ? "WATCHING" : "LISTED",
        variant: "neutral",
        buttonLabel: "View report",
        href: `/reports/${report.id}`,
      };
    case "MATCHED":
      return {
        hidden: false,
        stage: 3,
        stageName: "POTENTIAL MATCH",
        chip: "SUGGESTED",
        variant: "highlight",
        buttonLabel: "Review match →",
        href: match ? `/matches/${match.id}` : null,
      };
    case "VERIFYING":
      return {
        hidden: false,
        stage: 4,
        stageName: "VERIFICATION",
        chip: "VERIFYING",
        variant: "highlight",
        buttonLabel:
          report.type === "FOUND" ? "Review answers →" : "Continue →",
        href: match ? `/matches/${match.id}/verify` : null,
      };
    case "HANDOVER":
      return {
        hidden: false,
        stage: 5,
        stageName: "HANDOVER",
        chip: "HANDOVER",
        variant: "dark",
        buttonLabel: report.type === "FOUND" ? "Enter code →" : "Show code →",
        href: match ? `/matches/${match.id}/handover` : null,
      };
    case "CLOSED":
      return {
        hidden: false,
        stage: 6,
        stageName: "CLOSED",
        chip: "RETURNED",
        variant: "success",
        buttonLabel: "View summary",
        href: match ? `/matches/${match.id}/closed` : null,
      };
    case "CANCELLED":
    case "EXPIRED":
      return {
        hidden: true,
        stage: null,
        stageName: null,
        chip: "",
        variant: "neutral",
        buttonLabel: null,
        href: null,
      };
  }
}

const THUMBNAIL_BACKGROUNDS: Record<string, string> = {
  phone: "bg-accent",
  clothing: "bg-secondary",
  keys: "bg-mint",
  other: "bg-rose",
  default: "bg-secondary",
};

export function thumbnail(category?: { name: string; slug: string } | null): {
  initials: string;
  background: string;
} {
  if (!category?.name.trim()) {
    return { initials: "—", background: THUMBNAIL_BACKGROUNDS.default };
  }

  return {
    initials: category.name.trim().slice(0, 2),
    background:
      THUMBNAIL_BACKGROUNDS[category.slug] ?? THUMBNAIL_BACKGROUNDS.default,
  };
}

export interface DashboardActivity {
  id: string;
  occurredAt: Date;
  timeLabel: string;
  text: string;
  isNew: boolean;
}

export interface DashboardMatchActivity {
  id: string;
  score: number;
  itemTitle: string;
  suggestedAt: Date;
  ownerSeenAt: Date | null;
}

export interface DashboardClaimActivity {
  id: string;
  foundTitle: string;
  createdAt: Date;
  readAt: Date | null;
}

function sameNairobiDay(first: Date, second: Date): boolean {
  return (
    dateParts(first, { year: "numeric", month: "2-digit", day: "2-digit" }) ===
    dateParts(second, { year: "numeric", month: "2-digit", day: "2-digit" })
  );
}

function isYesterday(date: Date, now: Date): boolean {
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return sameNairobiDay(date, yesterday);
}

function activityTimeLabel(date: Date, now: Date): string {
  if (sameNairobiDay(date, now)) {
    return dateParts(date, {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  }
  if (isYesterday(date, now)) return "YESTERDAY";

  return dateParts(date, {
    weekday: "short",
    day: "2-digit",
    month: "short",
  }).toUpperCase();
}

export function activityFromReports(
  reports: readonly Pick<
    DashboardReport,
    "id" | "type" | "title" | "submittedAt"
  >[],
  now: Date,
  matches: readonly DashboardMatchActivity[] = [],
  claims: readonly DashboardClaimActivity[] = [],
): DashboardActivity[] {
  const recentBoundary = now.getTime() - 24 * 60 * 60 * 1000;

  const reportActivities = reports.flatMap((report) => {
    if (!report.submittedAt || !report.title?.trim()) return [];
    const text =
      report.type === "LOST"
        ? `You filed a lost report: ${report.title.trim()}.`
        : `You posted a found item: ${report.title.trim()}.`;
    const occurredAt = report.submittedAt;

    return [
      {
        id: report.id,
        occurredAt,
        timeLabel: activityTimeLabel(occurredAt, now),
        text,
        isNew:
          occurredAt.getTime() >= recentBoundary &&
          occurredAt.getTime() <= now.getTime(),
      },
    ];
  });
  const matchActivities = matches
    .filter((match) => match.itemTitle.trim())
    .map((match) => ({
      id: `match:${match.id}`,
      occurredAt: match.suggestedAt,
      timeLabel: activityTimeLabel(match.suggestedAt, now),
      text: `${match.score}% match for your ${match.itemTitle.trim()}. Review it now.`,
      isNew: match.ownerSeenAt === null,
    }));

  const claimActivities = claims
    .filter((claim) => claim.foundTitle.trim())
    .map((claim) => ({
      id: `claim:${claim.id}`,
      occurredAt: claim.createdAt,
      timeLabel: activityTimeLabel(claim.createdAt, now),
      text: `An owner has claimed ${claim.foundTitle.trim()}.`,
      isNew: claim.readAt === null,
    }));

  return [...reportActivities, ...matchActivities, ...claimActivities]
    .sort(
      (first, second) =>
        second.occurredAt.getTime() - first.occurredAt.getTime(),
    )
    .slice(0, 6);
}

function caseGroup(report: Pick<DashboardReport, "status">): number {
  switch (report.status) {
    case "DRAFT":
      return 0;
    case "MATCHED":
      return 1;
    case "VERIFYING":
      return 2;
    case "HANDOVER":
      return 3;
    case "OPEN":
      return 4;
    case "CLOSED":
      return 5;
    case "CANCELLED":
    case "EXPIRED":
      return 6;
  }
}

export function sortCases<
  T extends Pick<DashboardReport, "status" | "createdAt">,
>(cases: readonly T[]): T[] {
  return [...cases].sort((first, second) => {
    const groupDifference = caseGroup(first) - caseGroup(second);
    return (
      groupDifference || second.createdAt.getTime() - first.createdAt.getTime()
    );
  });
}

export function tabCounts(cases: readonly Pick<DashboardReport, "type">[]): {
  all: number;
  lost: number;
  found: number;
} {
  const lost = cases.filter((item) => item.type === "LOST").length;
  const found = cases.filter((item) => item.type === "FOUND").length;
  return { all: cases.length, lost, found };
}
