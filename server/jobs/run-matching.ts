import "server-only";

import {
  MatchRunStatus,
  Prisma,
  ReportStatus,
  ReportType,
} from "@/generated/prisma/client";

import { ALGO_VERSION } from "@/lib/matching";
import { prisma } from "@/server/db/client";
import {
  createMatch,
  evaluateLostReport,
  expireMatches,
  type MatchingReport,
} from "@/server/services/matching";

const LOCK_NAMESPACE = 1_381_325_129;
const LOCK_ID = 7;
const DEFAULT_BUDGET_MS = 50_000;
const BATCH_SIZE = 25;

const lostReportSelect = {
  id: true,
  reporterId: true,
  type: true,
  status: true,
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

type OpenLostReport = Prisma.ReportGetPayload<{
  select: typeof lostReportSelect;
}>;

export interface MatchingRunSummary {
  status: MatchRunStatus;
  pairsEvaluated: number;
  matchesCreated: number;
  matchesExpired: number;
}

export interface RunMatchingOptions {
  now?: Date;
  budgetMs?: number;
}

function summary(
  status: MatchRunStatus,
  pairsEvaluated = 0,
  matchesCreated = 0,
  matchesExpired = 0,
): MatchingRunSummary {
  return { status, pairsEvaluated, matchesCreated, matchesExpired };
}

export async function runMatching({
  now = new Date(),
  budgetMs = DEFAULT_BUDGET_MS,
}: RunMatchingOptions = {}): Promise<MatchingRunSummary> {
  return prisma.$transaction(
    async (tx) => {
      const lockRows = await tx.$queryRaw<Array<{ locked: boolean }>>`
      SELECT pg_try_advisory_xact_lock(${LOCK_NAMESPACE}, ${LOCK_ID}) AS locked
    `;
      if (lockRows[0]?.locked !== true) {
        await tx.matchRun.create({
          data: {
            startedAt: now,
            finishedAt: now,
            status: MatchRunStatus.SKIPPED,
            algoVersion: ALGO_VERSION,
            errorSummary: "Another matching run holds the advisory lock.",
          },
        });
        return summary(MatchRunStatus.SKIPPED);
      }

      const run = await tx.matchRun.create({
        data: {
          startedAt: now,
          status: MatchRunStatus.RUNNING,
          algoVersion: ALGO_VERSION,
        },
        select: { id: true },
      });

      const deadline = Date.now() + Math.max(0, budgetMs);
      let pairsEvaluated = 0;
      let matchesCreated = 0;
      let matchesExpired = 0;
      let failures = 0;
      let fatalFailure = false;
      let cursor: string | undefined;

      try {
        while (Date.now() < deadline) {
          const where: Prisma.ReportWhereInput = {
            type: ReportType.LOST,
            status: ReportStatus.OPEN,
            ...(cursor ? { id: { gt: cursor } } : {}),
          };
          const reports: OpenLostReport[] = await prisma.report.findMany({
            where,
            orderBy: { id: "asc" },
            take: BATCH_SIZE,
            select: lostReportSelect,
          });
          if (!reports.length) break;

          let budgetReached = false;
          for (const lostReport of reports) {
            if (Date.now() >= deadline) {
              budgetReached = true;
              break;
            }
            cursor = lostReport.id;
            try {
              const evaluation = await evaluateLostReport(
                lostReport as MatchingReport,
                now,
              );
              pairsEvaluated += evaluation.pairsEvaluated;
              for (const candidate of evaluation.candidates) {
                try {
                  const created = await createMatch(
                    lostReport.id,
                    candidate,
                    now,
                  );
                  if (created) matchesCreated++;
                } catch {
                  failures++;
                }
                if (Date.now() >= deadline) {
                  budgetReached = true;
                  break;
                }
              }
            } catch {
              failures++;
            }
            if (budgetReached) break;
          }

          if (budgetReached || reports.length < BATCH_SIZE) break;
        }
      } catch {
        failures++;
        fatalFailure = true;
      }

      try {
        matchesExpired = await expireMatches(now);
      } catch {
        failures++;
        fatalFailure = true;
      }

      const status =
        fatalFailure || failures > 0
          ? MatchRunStatus.FAILED
          : MatchRunStatus.OK;
      const errorSummary = failures
        ? `Skipped ${failures} report or pair failure(s).`
        : null;
      await tx.matchRun.update({
        where: { id: run.id },
        data: {
          finishedAt: new Date(),
          status,
          pairsEvaluated,
          matchesCreated,
          matchesExpired,
          errorSummary,
        },
      });
      return summary(status, pairsEvaluated, matchesCreated, matchesExpired);
    },
    {
      maxWait: 15_000,
      timeout: Math.max(0, budgetMs) + 10_000,
    },
  );
}
