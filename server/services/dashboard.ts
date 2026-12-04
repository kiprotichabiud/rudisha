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
  type DashboardClaimActivity,
  type DashboardActivity,
  type DashboardMatchActivity,
  type DashboardReport,
} from "@/lib/dashboard";
import { prisma } from "@/server/db/client";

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
  match: { id: string } | null;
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

function toDashboardCase(report: SelectedReport): DashboardCase {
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
    match:
      report.type === "LOST"
        ? (report.lostMatches[0] ?? null)
        : (report.foundMatches[0] ?? null),
  };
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

const dashboardClaimNotificationSelect = {
  id: true,
  createdAt: true,
  readAt: true,
  match: {
    select: {
      foundReport: { select: { title: true } },
    },
  },
} satisfies Prisma.NotificationSelect;

type SelectedDashboardClaimNotification = Prisma.NotificationGetPayload<{
  select: typeof dashboardClaimNotificationSelect;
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

function toDashboardClaimActivity(
  notification: SelectedDashboardClaimNotification,
): DashboardClaimActivity | null {
  const foundTitle = notification.match?.foundReport.title;
  if (!foundTitle) return null;

  return {
    id: notification.id,
    foundTitle,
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
    const [reports, matches, claimNotifications, unreadMatches] =
      await Promise.all([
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
        prisma.notification.findMany({
          where: {
            userId,
            type: NotificationType.VERIFICATION_REQUESTED,
          },
          orderBy: { createdAt: "desc" },
          take: 20,
          select: dashboardClaimNotificationSelect,
        }),
        getUnreadMatchCount(userId),
      ]);
    const cases = sortCases(reports.map(toDashboardCase));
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
        claimNotifications.flatMap((notification) => {
          const activity = toDashboardClaimActivity(notification);
          return activity ? [activity] : [];
        }),
      ),
      alert,
      unreadMatches,
    };
  },
);
