import "server-only";

import { Prisma, ReportStatus } from "@/generated/prisma/client";

import {
  activityFromReports,
  sortCases,
  tabCounts as getTabCounts,
  type DashboardActivity,
  type DashboardReport,
} from "@/lib/dashboard";
import { prisma } from "@/server/db/client";

const dashboardReportSelect = {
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
} satisfies Prisma.ReportSelect;

type SelectedReport = Prisma.ReportGetPayload<{
  select: typeof dashboardReportSelect;
}>;

export interface DashboardCase extends DashboardReport {
  title: string | null;
  area: { name: string };
  category: { name: string; slug: string } | null;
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
  };
}

export async function getDashboardData(userId: string): Promise<DashboardData> {
  const reports = await prisma.report.findMany({
    where: {
      reporterId: userId,
      status: { notIn: [ReportStatus.CANCELLED, ReportStatus.EXPIRED] },
    },
    orderBy: { updatedAt: "desc" },
    take: 20,
    select: dashboardReportSelect,
  });
  const cases = sortCases(reports.map(toDashboardCase));

  return {
    cases,
    tabCounts: getTabCounts(cases),
    activity: activityFromReports(cases, new Date()),
    alert: null,
    unreadMatches: 0,
  };
}
