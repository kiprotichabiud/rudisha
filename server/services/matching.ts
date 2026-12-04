import "server-only";

import {
  MatchStatus,
  NotificationType,
  Prisma,
  ReportStatus,
} from "@/generated/prisma/client";

import {
  ALGO_VERSION,
  makeReference,
  scorePair,
  type MatchReport,
  type MatchScore,
} from "@/lib/matching";
import { prisma } from "@/server/db/client";

const candidateReportSelect = {
  id: true,
  categoryId: true,
  areaId: true,
  title: true,
  description: true,
  specificPlace: true,
  locationRadiusM: true,
  occurredOn: true,
  windowStart: true,
  windowEnd: true,
  brand: true,
  color: true,
  distinguishingMarks: true,
} satisfies Prisma.ReportSelect;

export type MatchCandidate = Prisma.ReportGetPayload<{
  select: typeof candidateReportSelect;
}>;

export type MatchingReport = MatchCandidate & {
  reporterId: string;
  type: "LOST" | "FOUND";
  status: ReportStatus;
};

export interface ScoredCandidate extends MatchCandidate {
  score: MatchScore;
}

type MatchingDb = Pick<Prisma.TransactionClient, "match" | "report">;

function scoringInput(report: MatchCandidate): MatchReport {
  if (!report.categoryId || !report.areaId || !report.occurredOn) {
    throw new Error(
      "Matching requires a published report with category, area, and date.",
    );
  }
  return {
    categoryId: report.categoryId,
    areaId: report.areaId,
    title: report.title,
    description: report.description,
    specificPlace: report.specificPlace,
    locationRadiusM: report.locationRadiusM,
    occurredOn: report.occurredOn,
    windowStart: report.windowStart,
    windowEnd: report.windowEnd,
    brand: report.brand,
    color: report.color,
    distinguishingMarks: report.distinguishingMarks,
  };
}

function utcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export async function findCandidates(lostReport: MatchingReport) {
  if (lostReport.type !== "LOST" || lostReport.status !== ReportStatus.OPEN)
    return [];
  if (!lostReport.categoryId || !lostReport.areaId || !lostReport.occurredOn)
    return [];

  const lostDay = utcDay(lostReport.occurredOn);
  const earliest = new Date(lostDay);
  earliest.setUTCDate(earliest.getUTCDate() - 1);
  const latest = new Date(lostDay);
  latest.setUTCDate(latest.getUTCDate() + 30);

  return prisma.report.findMany({
    where: {
      id: { not: lostReport.id },
      reporterId: { not: lostReport.reporterId },
      type: "FOUND",
      status: ReportStatus.OPEN,
      categoryId: lostReport.categoryId,
      areaId: lostReport.areaId,
      occurredOn: { gte: earliest, lte: latest },
      foundMatches: { none: { lostReportId: lostReport.id } },
    },
    select: candidateReportSelect,
  });
}

export async function evaluateLostReport(
  lostReport: MatchingReport,
  now = new Date(),
) {
  if (lostReport.type !== "LOST" || lostReport.status !== ReportStatus.OPEN) {
    return { candidates: [], pairsEvaluated: 0 };
  }

  const activeCount = await prisma.match.count({
    where: {
      lostReportId: lostReport.id,
      status: MatchStatus.SUGGESTED,
      expiresAt: { gt: now },
    },
  });
  const slots = Math.max(0, 3 - activeCount);
  if (slots === 0) return { candidates: [], pairsEvaluated: 0 };

  const lostInput = scoringInput(lostReport);
  const candidates = await findCandidates(lostReport);
  const ranked = candidates
    .map((candidate) => ({
      ...candidate,
      score: scorePair(lostInput, scoringInput(candidate)),
    }))
    .filter(({ score }) => score.eligible && score.score >= 60)
    .sort((first, second) => second.score.score - first.score.score)
    .slice(0, slots);
  return { candidates: ranked, pairsEvaluated: candidates.length };
}

export async function matchLostReport(
  lostReport: MatchingReport,
  now = new Date(),
) {
  return (await evaluateLostReport(lostReport, now)).candidates;
}

async function recomputeLostStatusWith(
  db: MatchingDb,
  reportId: string,
  now: Date,
) {
  const activeCount = await db.match.count({
    where: {
      lostReportId: reportId,
      status: MatchStatus.SUGGESTED,
      expiresAt: { gt: now },
    },
  });
  await db.report.updateMany({
    where: {
      id: reportId,
      status: { in: [ReportStatus.OPEN, ReportStatus.MATCHED] },
    },
    data: {
      status: activeCount > 0 ? ReportStatus.MATCHED : ReportStatus.OPEN,
    },
  });
}

export async function recomputeLostStatus(reportId: string, now = new Date()) {
  await recomputeLostStatusWith(prisma, reportId, now);
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export async function createMatch(
  lostReportId: string,
  candidate: ScoredCandidate,
  now = new Date(),
) {
  if (!candidate.score.eligible || candidate.score.score < 60) return null;

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const lost = await tx.report.findUnique({
          where: { id: lostReportId },
          select: {
            id: true,
            reporterId: true,
            status: true,
            type: true,
            category: { select: { slug: true } },
          },
        });
        if (
          !lost ||
          lost.type !== "LOST" ||
          (lost.status !== ReportStatus.OPEN &&
            lost.status !== ReportStatus.MATCHED)
        )
          return null;
        if (!lost.category) return null;

        const found = await tx.report.findUnique({
          where: { id: candidate.id },
          select: { id: true, reporterId: true, type: true, status: true },
        });
        if (
          !found ||
          found.type !== "FOUND" ||
          found.status !== ReportStatus.OPEN ||
          found.reporterId === lost.reporterId
        )
          return null;

        const existing = await tx.match.findUnique({
          where: {
            lostReportId_foundReportId: {
              lostReportId,
              foundReportId: candidate.id,
            },
          },
          select: { id: true },
        });
        if (existing) return null;

        const match = await tx.match.create({
          data: {
            reference: makeReference(lost.category.slug, Math.random),
            lostReportId,
            foundReportId: candidate.id,
            status: MatchStatus.SUGGESTED,
            score: candidate.score.score,
            scoreLocation: candidate.score.scoreLocation,
            scoreText: candidate.score.scoreText,
            scoreAttributes: candidate.score.scoreAttributes,
            breakdown: candidate.score
              .breakdown as unknown as Prisma.InputJsonValue,
            algoVersion: ALGO_VERSION,
            suggestedAt: now,
            expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
          },
          select: { id: true },
        });
        await tx.notification.create({
          data: {
            userId: lost.reporterId,
            type: NotificationType.NEW_MATCH,
            matchId: match.id,
          },
        });
        await recomputeLostStatusWith(tx, lostReportId, now);
        return match;
      });
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
      const existingPair = await prisma.match.findUnique({
        where: {
          lostReportId_foundReportId: {
            lostReportId,
            foundReportId: candidate.id,
          },
        },
        select: { id: true },
      });
      if (existingPair) return null;
      if (attempt === 4) throw error;
    }
  }
  return null;
}

export async function expireMatches(now = new Date()) {
  const expired = await prisma.match.findMany({
    where: { status: MatchStatus.SUGGESTED, expiresAt: { lt: now } },
    select: { id: true, lostReportId: true },
  });
  if (!expired.length) return 0;

  const updated = await prisma.match.updateMany({
    where: {
      id: { in: expired.map(({ id }) => id) },
      status: MatchStatus.SUGGESTED,
      expiresAt: { lt: now },
    },
    data: { status: MatchStatus.EXPIRED },
  });
  for (const reportId of new Set(
    expired.map(({ lostReportId }) => lostReportId),
  )) {
    await recomputeLostStatus(reportId, now);
  }
  return updated.count;
}
