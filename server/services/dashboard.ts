import "server-only";

import { cache } from "react";

import {
  MatchStatus,
  NotificationType,
  Prisma,
  ReportStatus,
} from "@/generated/prisma/client";

import {
  activityFromReports,
  sortCases,
  tabCounts as getTabCounts,
  type DashboardActivity,
  type DashboardMatchActivity,
  type DashboardMatchContext,
  type DashboardReport,
  type DashboardVerificationActivity,
  type DashboardVerificationNotificationType,
} from "@/lib/dashboard";
import { prisma } from "@/server/db/client";

const VERIFICATION_NOTIFICATION_TYPES = [
  NotificationType.VERIFICATION_REQUESTED,
  NotificationType.ANSWERS_SUBMITTED,
  NotificationType.ANSWERS_APPROVED,
  NotificationType.ANSWERS_REJECTED,
] as const;

function dashboardReportSelect(now: Date) {
  return {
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
      where: { status: MatchStatus.SUGGESTED, expiresAt: { gt: now } },
      orderBy: { suggestedAt: "desc" },
      take: 1,
      select: { id: true },
    },
    foundMatches: {
      where: { status: MatchStatus.VERIFYING },
      orderBy: { claimedAt: "desc" },
      take: 1,
      select: { id: true },
    },
  } satisfies Prisma.ReportSelect;
}

type SelectedReport = Prisma.ReportGetPayload<{
  select: ReturnType<typeof dashboardReportSelect>;
}>;

export interface DashboardCase extends DashboardReport {
  title: string | null;
  area: { name: string };
  category: { name: string; slug: string } | null;
  match: DashboardMatchContext | null;
}

export interface DashboardAlert {
  matchId: string;
  view: "owner" | "finder";
  score: number;
  itemTitle: string;
  areaName: string;
  foundDate: Date;
}

export interface DashboardData {
  cases: DashboardCase[];
  tabCounts: ReturnType<typeof getTabCounts>;
  activity: DashboardActivity[];
  alert: DashboardAlert | null;
  unreadMatches: number;
}

const dashboardClaimedLostMatchSelect = {
  id: true,
  lostReportId: true,
  verificationAttempts: {
    orderBy: { attemptNo: "desc" },
    take: 1,
    select: { status: true },
  },
  _count: { select: { verificationAttempts: true } },
} satisfies Prisma.MatchSelect;

type SelectedClaimedLostMatch = Prisma.MatchGetPayload<{
  select: typeof dashboardClaimedLostMatchSelect;
}>;

function claimedMatchesByLostReport(
  matches: readonly SelectedClaimedLostMatch[],
): Map<string, DashboardMatchContext> {
  return new Map(
    matches.map((match) => [
      match.lostReportId,
      {
        id: match.id,
        verification: {
          attemptsUsed: match._count.verificationAttempts,
          pendingAttempt: match.verificationAttempts[0]?.status === "PENDING",
        },
      },
    ]),
  );
}

function toDashboardCase(
  report: SelectedReport,
  claimedByLostReport: ReadonlyMap<string, DashboardMatchContext>,
): DashboardCase {
  const isDraft = report.status === ReportStatus.DRAFT;

  return {
    id: report.id,
    type: report.type,
    status: report.status,
    title: report.title ?? (isDraft ? "Untitled draft" : null),
    occurredOn: report.occurredOn,
    submittedAt: report.submittedAt,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
    area: {
      name: report.area?.name ?? (isDraft ? "NO AREA YET" : ""),
    },
    category: report.category,
    match: toCaseMatch(report, claimedByLostReport),
  };
}

function toCaseMatch(
  report: SelectedReport,
  claimedByLostReport: ReadonlyMap<string, DashboardMatchContext>,
): DashboardMatchContext | null {
  if (report.type === "FOUND") {
    return report.foundMatches[0] ?? null;
  }

  if (report.status === ReportStatus.VERIFYING) {
    return claimedByLostReport.get(report.id) ?? null;
  }

  return report.lostMatches[0] ? { id: report.lostMatches[0].id } : null;
}

const dashboardMatchSelect = {
  id: true,
  score: true,
  suggestedAt: true,
  ownerSeenAt: true,
  lostReport: { select: { title: true } },
  foundReport: {
    select: {
      occurredOn: true,
      area: { select: { name: true } },
    },
  },
} satisfies Prisma.MatchSelect;

type SelectedDashboardMatch = Prisma.MatchGetPayload<{
  select: typeof dashboardMatchSelect;
}>;

const dashboardVerificationNotificationSelect = {
  id: true,
  type: true,
  createdAt: true,
  readAt: true,
  match: {
    select: {
      lostReport: { select: { title: true } },
      foundReport: { select: { title: true } },
    },
  },
} satisfies Prisma.NotificationSelect;

type SelectedDashboardVerificationNotification = Prisma.NotificationGetPayload<{
  select: typeof dashboardVerificationNotificationSelect;
}>;

function toDashboardMatchActivity(
  match: SelectedDashboardMatch,
): DashboardMatchActivity | null {
  if (!match.lostReport.title) return null;

  return {
    id: match.id,
    score: match.score,
    itemTitle: match.lostReport.title,
    suggestedAt: match.suggestedAt,
    ownerSeenAt: match.ownerSeenAt,
  };
}

function isVerificationNotificationType(
  type: NotificationType,
): type is DashboardVerificationNotificationType {
  return (VERIFICATION_NOTIFICATION_TYPES as readonly string[]).includes(type);
}

function toDashboardVerificationActivity(
  notification: SelectedDashboardVerificationNotification,
): DashboardVerificationActivity | null {
  const type = notification.type;
  if (!isVerificationNotificationType(type)) return null;
  // Finders are told about their found item; owners about their lost item.
  const itemTitle =
    type === "VERIFICATION_REQUESTED" || type === "ANSWERS_SUBMITTED"
      ? notification.match?.foundReport.title
      : notification.match?.lostReport.title;
  if (!itemTitle) return null;

  return {
    id: notification.id,
    type,
    itemTitle,
    createdAt: notification.createdAt,
    readAt: notification.readAt,
  };
}

export const getUnreadMatchCount = cache(async (userId: string) =>
  prisma.notification.count({
    where: { userId, type: NotificationType.NEW_MATCH, readAt: null },
  }),
);

export const getDashboardData = cache(
  async (userId: string): Promise<DashboardData> => {
    const now = new Date();
    const [
      reports,
      matches,
      claimedLostMatches,
      verificationNotifications,
      unreadMatches,
    ] = await Promise.all([
      prisma.report.findMany({
        where: {
          reporterId: userId,
          status: { notIn: [ReportStatus.CANCELLED, ReportStatus.EXPIRED] },
        },
        orderBy: { updatedAt: "desc" },
        take: 20,
        select: dashboardReportSelect(now),
      }),
      prisma.match.findMany({
        where: {
          status: MatchStatus.SUGGESTED,
          expiresAt: { gt: now },
          lostReport: { reporterId: userId },
        },
        orderBy: { suggestedAt: "desc" },
        take: 20,
        select: dashboardMatchSelect,
      }),
      prisma.match.findMany({
        where: {
          status: MatchStatus.VERIFYING,
          lostReport: { reporterId: userId },
        },
        orderBy: { claimedAt: "desc" },
        take: 20,
        select: dashboardClaimedLostMatchSelect,
      }),
      prisma.notification.findMany({
        where: {
          userId,
          type: { in: [...VERIFICATION_NOTIFICATION_TYPES] },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: dashboardVerificationNotificationSelect,
      }),
      getUnreadMatchCount(userId),
    ]);
    const claimedByLostReport = claimedMatchesByLostReport(claimedLostMatches);
    const cases = sortCases(
      reports.map((report) => toDashboardCase(report, claimedByLostReport)),
    );
    const newest = matches[0];
    const alert =
      newest?.lostReport.title &&
      newest.foundReport.occurredOn &&
      newest.foundReport.area?.name
        ? {
            matchId: newest.id,
            view: "owner" as const,
            score: newest.score,
            itemTitle: newest.lostReport.title,
            areaName: newest.foundReport.area.name,
            foundDate: newest.foundReport.occurredOn,
          }
        : null;

    return {
      cases,
      tabCounts: getTabCounts(cases),
      activity: activityFromReports(
        cases,
        now,
        matches.flatMap((match) => {
          const activity = toDashboardMatchActivity(match);
          return activity ? [activity] : [];
        }),
        verificationNotifications.flatMap((notification) => {
          const activity = toDashboardVerificationActivity(notification);
          return activity ? [activity] : [];
        }),
      ),
      alert,
      unreadMatches,
    };
  },
);
