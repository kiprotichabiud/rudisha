import "server-only";

import {
  MatchStatus,
  NotificationType,
  Prisma,
  ReportStatus,
} from "@/generated/prisma/client";

import { prisma } from "@/server/db/client";
import { recomputeLostStatus } from "@/server/services/matching";

export class NotFound extends Error {
  constructor() {
    super("Match not found.");
    this.name = "NotFound";
  }
}

export class InvalidState extends Error {
  constructor(message = "This match can no longer be changed.") {
    super(message);
    this.name = "InvalidState";
  }
}

const matchOwnerViewSelect = {
  id: true,
  reference: true,
  status: true,
  score: true,
  scoreLocation: true,
  scoreText: true,
  scoreAttributes: true,
  breakdown: true,
  suggestedAt: true,
  expiresAt: true,
  claimedAt: true,
  lostReport: {
    select: {
      title: true,
      category: { select: { name: true, slug: true } },
      area: { select: { name: true } },
      occurredOn: true,
      windowStart: true,
      windowEnd: true,
      description: true,
    },
  },
  foundReport: {
    select: {
      title: true,
      occurredOn: true,
      category: { select: { name: true, slug: true } },
      area: { select: { name: true } },
    },
  },
} satisfies Prisma.MatchSelect;

type SelectedOwnerMatch = Prisma.MatchGetPayload<{
  select: typeof matchOwnerViewSelect;
}>;

const claimContextSelect = {
  id: true,
  status: true,
  expiresAt: true,
  claimedAt: true,
  lostReportId: true,
  foundReportId: true,
  foundReport: { select: { reporterId: true } },
} satisfies Prisma.MatchSelect;

type SelectedClaimContext = Prisma.MatchGetPayload<{
  select: typeof claimContextSelect;
}>;

type Verdict = "MATCH" | "CLOSE" | "DIFFERENT";

function parseVerdicts(value: Prisma.JsonValue): {
  category: Verdict;
  area: Verdict;
  when: Verdict;
  description: Verdict;
} {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Match verdicts are unavailable.");
  }

  const record = value as Record<string, Prisma.JsonValue>;
  const verdict = (key: string): Verdict => {
    const candidate = record[key];
    if (
      candidate === "MATCH" ||
      candidate === "CLOSE" ||
      candidate === "DIFFERENT"
    ) {
      return candidate;
    }
    throw new Error("Match verdicts are unavailable.");
  };

  return {
    category: verdict("category"),
    area: verdict("area"),
    when: verdict("when"),
    description: verdict("description"),
  };
}

function toOwnerMatch(match: SelectedOwnerMatch) {
  return {
    id: match.id,
    reference: match.reference,
    status: match.status,
    score: match.score,
    scoreLocation: match.scoreLocation,
    scoreText: match.scoreText,
    scoreAttributes: match.scoreAttributes,
    suggestedAt: match.suggestedAt,
    expiresAt: match.expiresAt,
    claimedAt: match.claimedAt,
    lostReport: {
      title: match.lostReport.title,
      category: match.lostReport.category,
      area: match.lostReport.area,
      occurredOn: match.lostReport.occurredOn,
      windowStart: match.lostReport.windowStart,
      windowEnd: match.lostReport.windowEnd,
      description: match.lostReport.description,
    },
    foundReport: {
      title: match.foundReport.title,
      occurredOn: match.foundReport.occurredOn,
      category: match.foundReport.category,
      area: match.foundReport.area,
    },
    verdicts: parseVerdicts(match.breakdown),
  };
}

async function findOwnerMatch(userId: string, matchId: string) {
  const match = await prisma.match.findFirst({
    where: { id: matchId, lostReport: { reporterId: userId } },
    select: matchOwnerViewSelect,
  });
  if (!match) throw new NotFound();
  return toOwnerMatch(match);
}

export async function getMatchForOwner(userId: string, matchId: string) {
  return findOwnerMatch(userId, matchId);
}

export async function listMatchesForOwner(userId: string) {
  const matches = await prisma.match.findMany({
    where: { lostReport: { reporterId: userId } },
    orderBy: [{ suggestedAt: "desc" }, { score: "desc" }],
    select: matchOwnerViewSelect,
  });

  return matches.map(toOwnerMatch).sort((first, second) => {
    const statusOrder =
      Number(first.status !== MatchStatus.SUGGESTED) -
      Number(second.status !== MatchStatus.SUGGESTED);
    return (
      statusOrder ||
      second.score - first.score ||
      second.suggestedAt.getTime() - first.suggestedAt.getTime()
    );
  });
}

export async function markMatchSeen(
  userId: string,
  matchId: string,
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findFirst({
      where: { id: matchId, lostReport: { reporterId: userId } },
      select: { id: true, ownerSeenAt: true },
    });
    if (!match) throw new NotFound();

    if (match.ownerSeenAt === null) {
      await tx.match.updateMany({
        where: { id: matchId, ownerSeenAt: null },
        data: { ownerSeenAt: now },
      });
    }
    await tx.notification.updateMany({
      where: {
        matchId,
        userId,
        type: NotificationType.NEW_MATCH,
        readAt: null,
      },
      data: { readAt: now },
    });
  });
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

async function throwClaimConflict(
  matchId: string,
  context: SelectedClaimContext,
) {
  const liveStatuses = [MatchStatus.VERIFYING, MatchStatus.VERIFIED];
  const foundConflict = await prisma.match.findFirst({
    where: {
      id: { not: matchId },
      foundReportId: context.foundReportId,
      status: { in: liveStatuses },
    },
    select: { id: true },
  });
  if (foundConflict) {
    throw new InvalidState(
      "Someone else is already verifying this item. We will tell you if it becomes available again.",
    );
  }

  const lostConflict = await prisma.match.findFirst({
    where: {
      id: { not: matchId },
      lostReportId: context.lostReportId,
      status: { in: liveStatuses },
    },
    select: { id: true },
  });
  if (lostConflict) {
    throw new InvalidState(
      "You are already verifying another match for this report.",
    );
  }
}

export async function claimMatch(
  userId: string,
  matchId: string,
  now = new Date(),
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const match = await tx.match.findFirst({
        where: { id: matchId, lostReport: { reporterId: userId } },
        select: claimContextSelect,
      });
      if (!match) throw new NotFound();

      if (match.status === MatchStatus.VERIFYING) {
        return tx.match
          .findFirst({
            where: { id: matchId, lostReport: { reporterId: userId } },
            select: matchOwnerViewSelect,
          })
          .then((current) => {
            if (!current) throw new NotFound();
            return toOwnerMatch(current);
          });
      }
      if (match.status !== MatchStatus.SUGGESTED) throw new InvalidState();
      if (match.expiresAt.getTime() <= now.getTime()) {
        throw new InvalidState("This match suggestion has expired.");
      }

      const changed = await tx.match.updateMany({
        where: {
          id: matchId,
          status: MatchStatus.SUGGESTED,
          expiresAt: { gt: now },
          lostReport: { reporterId: userId },
        },
        data: { status: MatchStatus.VERIFYING, claimedAt: now },
      });

      if (changed.count !== 1) {
        const current = await tx.match.findFirst({
          where: { id: matchId, lostReport: { reporterId: userId } },
          select: { status: true },
        });
        if (current?.status === MatchStatus.VERIFYING) {
          const ownerMatch = await tx.match.findFirst({
            where: { id: matchId, lostReport: { reporterId: userId } },
            select: matchOwnerViewSelect,
          });
          if (!ownerMatch) throw new NotFound();
          return toOwnerMatch(ownerMatch);
        }
        throw new InvalidState();
      }

      const lostChanged = await tx.report.updateMany({
        where: {
          id: match.lostReportId,
          type: "LOST",
          status: { in: [ReportStatus.OPEN, ReportStatus.MATCHED] },
        },
        data: { status: ReportStatus.VERIFYING },
      });
      const foundChanged = await tx.report.updateMany({
        where: {
          id: match.foundReportId,
          type: "FOUND",
          status: ReportStatus.OPEN,
        },
        data: { status: ReportStatus.VERIFYING },
      });
      if (lostChanged.count !== 1 || foundChanged.count !== 1) {
        throw new InvalidState();
      }

      await tx.notification.create({
        data: {
          userId: match.foundReport.reporterId,
          type: NotificationType.VERIFICATION_REQUESTED,
          matchId,
        },
      });

      const ownerMatch = await tx.match.findFirst({
        where: { id: matchId, lostReport: { reporterId: userId } },
        select: matchOwnerViewSelect,
      });
      if (!ownerMatch) throw new NotFound();
      return toOwnerMatch(ownerMatch);
    });
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;

    const context = await prisma.match.findFirst({
      where: { id: matchId, lostReport: { reporterId: userId } },
      select: claimContextSelect,
    });
    if (!context) throw new NotFound();
    await throwClaimConflict(matchId, context);
    throw new InvalidState();
  }
}

export async function dismissMatch(
  userId: string,
  matchId: string,
  now = new Date(),
) {
  const lostReportId = await prisma.$transaction(async (tx) => {
    const match = await tx.match.findFirst({
      where: { id: matchId, lostReport: { reporterId: userId } },
      select: { id: true, status: true, lostReportId: true },
    });
    if (!match) throw new NotFound();
    if (match.status !== MatchStatus.SUGGESTED) throw new InvalidState();

    const changed = await tx.match.updateMany({
      where: {
        id: matchId,
        status: MatchStatus.SUGGESTED,
        lostReport: { reporterId: userId },
      },
      data: { status: MatchStatus.DISMISSED, dismissedAt: now },
    });
    if (changed.count !== 1) throw new InvalidState();

    await tx.notification.updateMany({
      where: {
        matchId,
        userId,
        type: NotificationType.NEW_MATCH,
        readAt: null,
      },
      data: { readAt: now },
    });

    return match.lostReportId;
  });

  await recomputeLostStatus(lostReportId, now);
}
