import "server-only";

import { randomInt } from "node:crypto";
import {
  HandoverStatus,
  MatchStatus,
  NotificationType,
  Prisma,
  ReportStatus,
} from "@/generated/prisma/client";
import { z } from "zod";

import {
  decryptHandoverCode,
  encryptHandoverCode,
} from "@/lib/crypto/handover";
import {
  canRegenerate,
  codesMatch,
  expiryCountdown,
  generateCode,
  handoverScreenState,
  normaliseCode,
  triesLeft,
  type HandoverRole,
} from "@/lib/handover";
import { prisma } from "@/server/db/client";

const HANDOVER_LIFETIME_MS = 24 * 60 * 60 * 1000;
const MAX_FAILED_ENTRIES = 5;
const REGENERATION_LIMIT_MESSAGE =
  "You have used all new-code requests. Email support@rudisha.app.";

export class NotFound extends Error {
  constructor() {
    super("Handover not found.");
    this.name = "NotFound";
  }
}

export class InvalidState extends Error {
  constructor(message = "This handover can no longer be changed.") {
    super(message);
    this.name = "InvalidState";
  }
}

export class ValidationFailed extends Error {
  readonly issues: z.ZodIssue[];

  constructor(issues: z.ZodIssue[]) {
    super("Handover details need attention.");
    this.name = "ValidationFailed";
    this.issues = issues;
  }
}

export async function createHandover(
  tx: Prisma.TransactionClient,
  matchId: string,
  now: Date,
) {
  const code = generateCode(randomInt);
  const handover = await tx.handover.create({
    data: {
      matchId,
      status: HandoverStatus.PENDING,
      codeEnc: encryptHandoverCode(code),
      failedEntries: 0,
      regenerations: 0,
      codeExpiresAt: new Date(now.getTime() + HANDOVER_LIFETIME_MS),
    },
    select: { id: true },
  });

  return { id: handover.id };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function backfillVerifiedHandovers(now = new Date()) {
  const matches = await prisma.match.findMany({
    where: { status: MatchStatus.VERIFIED, handover: null },
    select: { id: true },
  });

  let created = 0;
  for (const match of matches) {
    try {
      await prisma.$transaction((tx) => createHandover(tx, match.id, now));
      created += 1;
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
    }
  }
  return created;
}

export async function deleteHandoverForReset(
  tx: Prisma.TransactionClient,
  matchId: string,
) {
  return tx.handover.deleteMany({ where: { matchId } });
}

const partySelect = {
  id: true,
  reference: true,
  status: true,
  lostReport: { select: { reporterId: true } },
  foundReport: {
    select: {
      reporterId: true,
    },
  },
} satisfies Prisma.MatchSelect;

const ownerHandoverSelect = {
  id: true,
  status: true,
  codeEnc: true,
  failedEntries: true,
  regenerations: true,
  codeExpiresAt: true,
  match: {
    select: {
      id: true,
      reference: true,
      status: true,
      foundReport: {
        select: {
          id: true,
          title: true,
          category: { select: { name: true } },
          description: true,
          brand: true,
          color: true,
          distinguishingMarks: true,
          identifiers: true,
          specificPlace: true,
          itemLocation: true,
          itemLocationNote: true,
          photos: {
            orderBy: { position: "asc" },
            select: { id: true, contentType: true, position: true },
          },
        },
      },
    },
  },
} satisfies Prisma.HandoverSelect;

const finderHandoverSelect = {
  id: true,
  status: true,
  failedEntries: true,
  codeExpiresAt: true,
  match: {
    select: {
      id: true,
      reference: true,
      status: true,
      foundReport: {
        select: {
          title: true,
          category: { select: { name: true } },
        },
      },
    },
  },
} satisfies Prisma.HandoverSelect;

export async function getHandoverForParty(userId: string, matchId: string) {
  const match = await prisma.match.findFirst({
    where: {
      id: matchId,
      status: { in: [MatchStatus.VERIFIED, MatchStatus.CLOSED] },
      OR: [
        { lostReport: { reporterId: userId } },
        { foundReport: { reporterId: userId } },
      ],
    },
    select: partySelect,
  });
  if (!match) throw new NotFound();

  const role: HandoverRole =
    match.lostReport.reporterId === userId ? "owner" : "finder";

  if (role === "owner") {
    const handover = await prisma.handover.findUnique({
      where: { matchId },
      select: ownerHandoverSelect,
    });
    if (!handover) throw new NotFound();

    const expired =
      handover.status === HandoverStatus.PENDING &&
      handover.codeExpiresAt.getTime() <= Date.now();
    if (expired) {
      await prisma.handover.updateMany({
        where: {
          id: handover.id,
          status: HandoverStatus.PENDING,
          codeExpiresAt: { lte: new Date() },
        },
        data: { status: HandoverStatus.EXPIRED },
      });
    }

    const record = {
      status: expired ? HandoverStatus.EXPIRED : handover.status,
      failedEntries: handover.failedEntries,
      codeExpiresAt: handover.codeExpiresAt,
    };
    const screenState = handoverScreenState("owner", record, match, new Date());
    if (screenState === "notFound") throw new NotFound();

    return {
      role,
      id: match.id,
      reference: match.reference,
      screenState,
      handover: {
        code:
          screenState === "ownerCode"
            ? decryptHandoverCode(handover.codeEnc)
            : null,
        countdown: expiryCountdown(new Date(), handover.codeExpiresAt),
        codeExpiresAt: handover.codeExpiresAt,
        regenerations: handover.regenerations,
      },
      foundReport: handover.match.foundReport,
    };
  }

  const handover = await prisma.handover.findUnique({
    where: { matchId },
    select: finderHandoverSelect,
  });
  if (!handover) throw new NotFound();

  const expired =
    handover.status === HandoverStatus.PENDING &&
    handover.codeExpiresAt.getTime() <= Date.now();
  if (expired) {
    await prisma.handover.updateMany({
      where: {
        id: handover.id,
        status: HandoverStatus.PENDING,
        codeExpiresAt: { lte: new Date() },
      },
      data: { status: HandoverStatus.EXPIRED },
    });
  }

  const record = {
    status: expired ? HandoverStatus.EXPIRED : handover.status,
    failedEntries: handover.failedEntries,
    codeExpiresAt: handover.codeExpiresAt,
  };
  const screenState = handoverScreenState("finder", record, match, new Date());
  if (screenState === "notFound") throw new NotFound();

  return {
    role,
    id: match.id,
    reference: match.reference,
    screenState,
    triesLeft: triesLeft(handover.failedEntries),
    foundReport: handover.match.foundReport,
  };
}

const enterCodeSchema = z.string();

async function markExpired(
  tx: Prisma.TransactionClient,
  handoverId: string,
  now: Date,
) {
  await tx.handover.updateMany({
    where: {
      id: handoverId,
      status: HandoverStatus.PENDING,
      codeExpiresAt: { lte: now },
    },
    data: { status: HandoverStatus.EXPIRED },
  });
}

async function closeCompletedMatch(
  tx: Prisma.TransactionClient,
  match: {
    id: string;
    lostReportId: string;
    foundReportId: string;
    ownerId: string;
    finderId: string;
  },
  handoverId: string,
  finderId: string,
  now: Date,
) {
  const completed = await tx.handover.updateMany({
    where: { id: handoverId, status: HandoverStatus.PENDING },
    data: {
      status: HandoverStatus.COMPLETED,
      confirmedById: finderId,
      completedAt: now,
    },
  });
  if (completed.count !== 1) throw new InvalidState();

  const matchUpdate = await tx.match.updateMany({
    where: { id: match.id, status: MatchStatus.VERIFIED },
    data: { status: MatchStatus.CLOSED, closedAt: now },
  });
  const [lostReportUpdate, foundReportUpdate] = await Promise.all([
    tx.report.updateMany({
      where: {
        id: match.lostReportId,
        type: "LOST",
        status: ReportStatus.HANDOVER,
      },
      data: { status: ReportStatus.CLOSED, closedAt: now },
    }),
    tx.report.updateMany({
      where: {
        id: match.foundReportId,
        type: "FOUND",
        status: ReportStatus.HANDOVER,
      },
      data: { status: ReportStatus.CLOSED, closedAt: now },
    }),
  ]);
  if (
    matchUpdate.count !== 1 ||
    lostReportUpdate.count !== 1 ||
    foundReportUpdate.count !== 1
  ) {
    throw new InvalidState();
  }

  const otherSuggestions = await tx.match.findMany({
    where: {
      id: { not: match.id },
      status: MatchStatus.SUGGESTED,
      OR: [
        { lostReportId: match.lostReportId },
        { foundReportId: match.foundReportId },
      ],
    },
    select: { id: true, lostReportId: true },
  });
  if (otherSuggestions.length > 0) {
    await tx.match.updateMany({
      where: {
        id: { in: otherSuggestions.map(({ id }) => id) },
        status: MatchStatus.SUGGESTED,
      },
      data: { status: MatchStatus.EXPIRED },
    });

    const affectedLostReportIds = new Set(
      otherSuggestions
        .map(({ lostReportId }) => lostReportId)
        .filter((id) => id !== match.lostReportId),
    );
    for (const reportId of affectedLostReportIds) {
      const activeSuggestions = await tx.match.count({
        where: {
          lostReportId: reportId,
          status: MatchStatus.SUGGESTED,
          expiresAt: { gt: now },
        },
      });
      await tx.report.updateMany({
        where: {
          id: reportId,
          type: "LOST",
          status: { in: [ReportStatus.OPEN, ReportStatus.MATCHED] },
        },
        data: {
          status:
            activeSuggestions > 0 ? ReportStatus.MATCHED : ReportStatus.OPEN,
        },
      });
    }
  }

  await tx.notification.createMany({
    data: [match.ownerId, match.finderId].map((userId) => ({
      userId,
      matchId: match.id,
      type: NotificationType.HANDOVER_COMPLETED,
    })),
  });
}

export async function enterCode(
  finderId: string,
  matchId: string,
  input: unknown,
  now = new Date(),
) {
  const parsed = enterCodeSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationFailed(parsed.error.issues);
  }
  const code = normaliseCode(parsed.data);
  if (!code) {
    throw new ValidationFailed([
      {
        code: "custom",
        path: ["code"],
        message: "Enter a six-digit code.",
      },
    ]);
  }

  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findFirst({
      where: {
        id: matchId,
        status: MatchStatus.VERIFIED,
        foundReport: { reporterId: finderId },
      },
      select: {
        id: true,
        lostReportId: true,
        foundReportId: true,
        lostReport: { select: { reporterId: true } },
        foundReport: { select: { reporterId: true } },
      },
    });
    if (!match) throw new NotFound();

    const handover = await tx.handover.findUnique({
      where: { matchId },
      select: {
        id: true,
        status: true,
        codeExpiresAt: true,
        failedEntries: true,
      },
    });
    if (!handover) throw new NotFound();
    if (handover.status === HandoverStatus.COMPLETED) {
      throw new InvalidState("This handover is already complete.");
    }
    if (
      handover.status === HandoverStatus.EXPIRED ||
      handover.codeExpiresAt.getTime() <= now.getTime()
    ) {
      await markExpired(tx, handover.id, now);
      return { state: "expired" as const, triesLeft: 0 };
    }
    if (handover.status !== HandoverStatus.PENDING) {
      throw new InvalidState();
    }

    const attempt = await tx.handover.updateMany({
      where: {
        id: handover.id,
        status: HandoverStatus.PENDING,
        failedEntries: { lt: MAX_FAILED_ENTRIES },
        codeExpiresAt: { gt: now },
      },
      data: { failedEntries: { increment: 1 } },
    });
    if (attempt.count !== 1) {
      const current = await tx.handover.findUnique({
        where: { id: handover.id },
        select: {
          status: true,
          failedEntries: true,
          codeExpiresAt: true,
        },
      });
      if (!current) throw new NotFound();
      if (
        current.status === HandoverStatus.EXPIRED ||
        current.codeExpiresAt.getTime() <= now.getTime()
      ) {
        await markExpired(tx, handover.id, now);
        return { state: "expired" as const, triesLeft: 0 };
      }
      if (
        current.status === HandoverStatus.PENDING &&
        current.failedEntries >= 5
      ) {
        return { state: "locked" as const, triesLeft: 0 };
      }
      if (current.status === HandoverStatus.COMPLETED) {
        throw new InvalidState("This handover is already complete.");
      }
      throw new InvalidState();
    }

    const current = await tx.handover.findUnique({
      where: { id: handover.id },
      select: { codeEnc: true, failedEntries: true },
    });
    if (!current) throw new NotFound();
    const expectedCode = decryptHandoverCode(current.codeEnc);
    const remaining = triesLeft(current.failedEntries);
    if (!codesMatch(code, expectedCode)) {
      return {
        state: remaining === 0 ? ("locked" as const) : ("wrongCode" as const),
        triesLeft: remaining,
      };
    }

    await closeCompletedMatch(
      tx,
      {
        id: match.id,
        lostReportId: match.lostReportId,
        foundReportId: match.foundReportId,
        ownerId: match.lostReport.reporterId,
        finderId: match.foundReport.reporterId,
      },
      handover.id,
      finderId,
      now,
    );

    return { state: "completed" as const, triesLeft: remaining };
  });
}

export async function regenerateCode(
  ownerId: string,
  matchId: string,
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findFirst({
      where: {
        id: matchId,
        status: { in: [MatchStatus.VERIFIED, MatchStatus.CLOSED] },
        lostReport: { reporterId: ownerId },
      },
      select: { id: true },
    });
    if (!match) throw new NotFound();

    const handover = await tx.handover.findUnique({
      where: { matchId },
      select: { id: true, status: true, regenerations: true },
    });
    if (!handover) throw new NotFound();
    if (handover.status === HandoverStatus.COMPLETED) {
      throw new InvalidState("A completed handover cannot get a new code.");
    }
    if (!canRegenerate(handover.regenerations)) {
      throw new InvalidState(REGENERATION_LIMIT_MESSAGE);
    }

    const code = generateCode(randomInt);
    const codeExpiresAt = new Date(now.getTime() + HANDOVER_LIFETIME_MS);
    const updated = await tx.handover.updateMany({
      where: {
        id: handover.id,
        status: { not: HandoverStatus.COMPLETED },
        regenerations: { lt: 3 },
      },
      data: {
        status: HandoverStatus.PENDING,
        codeEnc: encryptHandoverCode(code),
        failedEntries: 0,
        codeExpiresAt,
        regenerations: { increment: 1 },
      },
    });
    if (updated.count !== 1) {
      const current = await tx.handover.findUnique({
        where: { id: handover.id },
        select: { status: true, regenerations: true },
      });
      if (!current) throw new NotFound();
      if (current.regenerations >= 3) {
        throw new InvalidState(REGENERATION_LIMIT_MESSAGE);
      }
      throw new InvalidState();
    }

    return {
      code,
      regenerations: handover.regenerations + 1,
      codeExpiresAt,
    };
  });
}
