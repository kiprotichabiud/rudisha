import { CLOSURE_ENABLED } from "@/lib/nav";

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

export interface DashboardVerificationContext {
  attemptsUsed: number;
  pendingAttempt: boolean;
}

export interface DashboardMatchContext {
  id: string;
  verification?: DashboardVerificationContext | null;
}

export type DashboardChipVariant = "neutral" | "success" | "highlight" | "dark";
export type DashboardButtonVariant = "ghost" | "dark";

export interface CaseStatus {
  hidden: boolean;
  stage: number | null;
  stageName: string | null;
  chip: string;
  variant: DashboardChipVariant;
  buttonLabel: string | null;
  buttonVariant: DashboardButtonVariant;
  href: string | null;
  buttonDisabled?: boolean;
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
        buttonVariant: "ghost",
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
        buttonVariant: "ghost",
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
        buttonVariant: "dark",
        href: match ? `/matches/${match.id}` : null,
      };
    case "VERIFYING": {
      if (report.type === "FOUND") {
        return {
          hidden: false,
          stage: 4,
          stageName: "VERIFICATION",
          chip: "VERIFYING",
          variant: "highlight",
          buttonLabel: "Review answers →",
          buttonVariant: "dark",
          href: match ? `/matches/${match.id}/review` : null,
        };
      }

      const verification = match?.verification ?? null;
      if (verification?.pendingAttempt) {
        return {
          hidden: false,
          stage: 4,
          stageName: "VERIFICATION",
          chip: "WAITING",
          variant: "neutral",
          buttonLabel: "View status",
          buttonVariant: "ghost",
          href: match ? `/matches/${match.id}/verify` : null,
        };
      }

      return {
        hidden: false,
        stage: 4,
        stageName: "VERIFICATION",
        chip: "VERIFYING",
        variant: "highlight",
        buttonLabel: "Continue →",
        buttonVariant: "dark",
        href: match ? `/matches/${match.id}/verify` : null,
      };
    }
    case "HANDOVER":
      return {
        hidden: false,
        stage: 5,
        stageName: "HANDOVER",
        chip: "HANDOVER",
        variant: "dark",
        buttonLabel: report.type === "FOUND" ? "Enter code →" : "Show code →",
        buttonVariant: "dark",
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
        buttonVariant: "ghost",
        href: match ? `/matches/${match.id}/closed` : null,
        buttonDisabled: !CLOSURE_ENABLED,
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
        buttonVariant: "dark",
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
  href?: string;
}

export interface DashboardMatchActivity {
  id: string;
  score: number;
  itemTitle: string;
  suggestedAt: Date;
  ownerSeenAt: Date | null;
}

export type DashboardActivityNotificationType =
  | "VERIFICATION_REQUESTED"
  | "ANSWERS_SUBMITTED"
  | "ANSWERS_APPROVED"
  | "ANSWERS_REJECTED"
  | "HANDOVER_COMPLETED";

export interface DashboardNotificationActivity {
  id: string;
  type: DashboardActivityNotificationType;
  matchId: string | null;
  /** Finder notifications carry the found title; owner notifications the lost title. */
  itemTitle: string;
  createdAt: Date;
  readAt: Date | null;
}

export function dashboardNotificationText(
  type: DashboardActivityNotificationType,
  itemTitle: string,
): string {
  switch (type) {
    case "VERIFICATION_REQUESTED":
      return `An owner has claimed ${itemTitle}.`;
    case "ANSWERS_SUBMITTED":
      return `An owner answered your questions for ${itemTitle}. Review them now.`;
    case "ANSWERS_APPROVED":
      return `Approved! ${itemTitle} is ready for handover.`;
    case "ANSWERS_REJECTED":
      return `Your answers for ${itemTitle} weren't a match.`;
    case "HANDOVER_COMPLETED":
      return `Handover complete for ${itemTitle}.`;
  }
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
  notifications: readonly DashboardNotificationActivity[] = [],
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

  const notificationActivities = notifications
    .filter((item) => item.itemTitle.trim())
    .map((item) => ({
      id: `verification:${item.id}`,
      occurredAt: item.createdAt,
      timeLabel: activityTimeLabel(item.createdAt, now),
      text: dashboardNotificationText(item.type, item.itemTitle.trim()),
      isNew: item.readAt === null,
      ...(item.type === "ANSWERS_SUBMITTED" && item.matchId
        ? { href: `/matches/${item.matchId}/review` }
        : {}),
    }));

  return [...reportActivities, ...matchActivities, ...notificationActivities]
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
