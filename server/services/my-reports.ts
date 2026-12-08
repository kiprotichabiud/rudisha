import "server-only";

import { Prisma, type ReportType } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";

import { NotFound } from "@/server/services/reports";

// Owner-only reads for the "My reports" list and detail (spec 10b).
// Every query filters by reporterId, so another user's report is simply not found.

const listSelect = {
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

export type MyReportListItem = Prisma.ReportGetPayload<{
  select: typeof listSelect;
}>;

export async function listMyReports(
  userId: string,
  options: { type?: ReportType } = {},
): Promise<MyReportListItem[]> {
  return prisma.report.findMany({
    where: {
      reporterId: userId,
      ...(options.type && { type: options.type }),
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
    select: listSelect,
  });
}

const detailSelect = {
  id: true,
  type: true,
  status: true,
  title: true,
  description: true,
  occurredOn: true,
  windowStart: true,
  windowEnd: true,
  locationRadiusM: true,
  specificPlace: true,
  brand: true,
  color: true,
  distinguishingMarks: true,
  identifiers: true,
  privateNotes: true,
  itemLocation: true,
  itemLocationNote: true,
  submittedAt: true,
  createdAt: true,
  updatedAt: true,
  area: { select: { name: true } },
  category: { select: { name: true, slug: true } },
  // Prompts only. The expected answers are never selected here.
  verificationQuestions: {
    orderBy: { position: "asc" },
    select: { position: true, prompt: true },
  },
} satisfies Prisma.ReportSelect;

export type MyReportDetail = Prisma.ReportGetPayload<{
  select: typeof detailSelect;
}>;

export async function getMyReport(
  userId: string,
  reportId: string,
): Promise<MyReportDetail> {
  const report = await prisma.report.findFirst({
    where: { id: reportId, reporterId: userId },
    select: detailSelect,
  });
  if (!report) throw new NotFound();
  return report;
}
