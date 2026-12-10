import "server-only";

import {
  MatchStatus,
  NotificationType,
  Prisma,
  ReportStatus,
  VerificationStatus,
} from "@/generated/prisma/client";
import { z } from "zod";

import {
  answersSchema,
  attemptsLeft,
  finderReviewScreenState,
  reviewNoteSchema,
  reviewOutcome,
  verificationScreenState,
} from "@/lib/verification";
import { decryptAnswer, encryptAnswer } from "@/lib/crypto/answers";
import { prisma } from "@/server/db/client";
import { createHandover } from "@/server/services/handover";

export class NotFound extends Error {
  constructor() {
    super("Verification not found.");
    this.name = "NotFound";
  }
}

export class InvalidState extends Error {
  constructor(message = "This verification can no longer be changed.") {
    super(message);
    this.name = "InvalidState";
  }
}

export class ValidationFailed extends Error {
  readonly issues: z.ZodIssue[];

  constructor(issues: z.ZodIssue[]) {
    super("Verification details need attention.");
    this.name = "ValidationFailed";
    this.issues = issues;
  }
}

const ownerVerificationSelect = {
  id: true,
  reference: true,
  status: true,
  foundReport: {
    select: {
      title: true,
      occurredOn: true,
      category: { select: { name: true, slug: true } },
      area: { select: { name: true } },
      verificationQuestions: {
        orderBy: { position: "asc" },
        select: { id: true, position: true, prompt: true },
      },
    },
  },
  verificationAttempts: {
    orderBy: { attemptNo: "asc" },
    select: {
      attemptNo: true,
      status: true,
      submittedAt: true,
      reviewNote: true,
    },
  },
} satisfies Prisma.MatchSelect;

type OwnerVerificationRecord = Prisma.MatchGetPayload<{
  select: typeof ownerVerificationSelect;
}>;

function toOwnerVerification(match: OwnerVerificationRecord) {
  const latestAttempt = match.verificationAttempts.at(-1) ?? null;
  const attempts = match.verificationAttempts.map(({ attemptNo, status }) => ({
    attemptNo,
    status,
  }));

  return {
    id: match.id,
    reference: match.reference,
    status: match.status,
    foundReport: {
      title: match.foundReport.title,
      occurredOn: match.foundReport.occurredOn,
      category: match.foundReport.category,
      area: match.foundReport.area,
    },
    questions: match.foundReport.verificationQuestions,
    attemptsUsed: match.verificationAttempts.length,
    latestAttempt: latestAttempt
      ? {
          status: latestAttempt.status,
          attemptNo: latestAttempt.attemptNo,
          submittedAt: latestAttempt.submittedAt,
          reviewNote:
            latestAttempt.status === VerificationStatus.REJECTED
              ? latestAttempt.reviewNote
              : null,
        }
      : null,
    screenState: verificationScreenState(
      { status: match.status, isOwner: true },
      attempts,
    ),
  };
}

export async function getVerificationForOwner(userId: string, matchId: string) {
  const match = await prisma.match.findFirst({
    where: { id: matchId, lostReport: { reporterId: userId } },
    select: ownerVerificationSelect,
  });

  if (!match) throw new NotFound();
  return toOwnerVerification(match);
}

const submitContextSelect = {
  id: true,
  status: true,
  foundReport: {
    select: {
      reporterId: true,
      verificationQuestions: {
        orderBy: { position: "asc" },
        select: { id: true },
      },
    },
  },
  _count: { select: { verificationAttempts: true } },
  verificationAttempts: {
    where: { status: VerificationStatus.PENDING },
    take: 1,
    select: { id: true },
  },
} satisfies Prisma.MatchSelect;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

const ANSWERS_ALREADY_PENDING = "Your answers are already with the finder.";

export async function submitAnswers(
  userId: string,
  matchId: string,
  answers: unknown,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const match = await tx.match.findFirst({
        where: { id: matchId, lostReport: { reporterId: userId } },
        select: submitContextSelect,
      });
      if (!match) throw new NotFound();
      if (match.status !== MatchStatus.VERIFYING) throw new InvalidState();
      if (match.verificationAttempts.length > 0) {
        throw new InvalidState(ANSWERS_ALREADY_PENDING);
      }

      const attemptsUsed = match._count.verificationAttempts;
      if (attemptsUsed >= 3) {
        throw new InvalidState("You have used all three attempts.");
      }

      const parsed = answersSchema(
        match.foundReport.verificationQuestions.map(({ id }) => id),
      ).safeParse(answers);
      if (!parsed.success) throw new ValidationFailed(parsed.error.issues);

      const attemptNo = attemptsUsed + 1;
      const attempt = await tx.verificationAttempt.create({
        data: {
          matchId,
          attemptNo,
          status: VerificationStatus.PENDING,
        },
        select: { id: true, attemptNo: true, status: true, submittedAt: true },
      });

      await tx.verificationAnswer.createMany({
        data: parsed.data.map(({ questionId, answer }) => ({
          attemptId: attempt.id,
          questionId,
          answerEnc: encryptAnswer(answer),
        })),
      });

      await tx.notification.create({
        data: {
          userId: match.foundReport.reporterId,
          matchId,
          type: NotificationType.ANSWERS_SUBMITTED,
        },
      });

      return {
        id: attempt.id,
        attemptNo: attempt.attemptNo,
        status: attempt.status,
        submittedAt: attempt.submittedAt,
      };
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new InvalidState(ANSWERS_ALREADY_PENDING);
    }
    throw error;
  }
}

const reviewAttemptSelect = {
  id: true,
  matchId: true,
  attemptNo: true,
  status: true,
  match: {
    select: {
      id: true,
      status: true,
      lostReportId: true,
      foundReportId: true,
      lostReport: { select: { reporterId: true, status: true } },
      foundReport: { select: { reporterId: true, status: true } },
    },
  },
} satisfies Prisma.VerificationAttemptSelect;

export async function reviewAttempt(
  finderUserId: string,
  attemptId: string,
  decision: "approve" | "reject",
  note?: string,
) {
  const parsedNote = reviewNoteSchema.safeParse(note);
  if (!parsedNote.success) throw new ValidationFailed(parsedNote.error.issues);

  return prisma.$transaction(async (tx) => {
    const attempt = await tx.verificationAttempt.findFirst({
      where: { id: attemptId },
      select: reviewAttemptSelect,
    });
    if (!attempt || attempt.match.foundReport.reporterId !== finderUserId) {
      throw new NotFound();
    }
    if (
      attempt.status !== VerificationStatus.PENDING ||
      attempt.match.status !== MatchStatus.VERIFYING
    ) {
      throw new InvalidState();
    }

    const outcome = reviewOutcome({ attemptNo: attempt.attemptNo, decision });
    const now = new Date();
    const attemptUpdate = await tx.verificationAttempt.updateMany({
      where: { id: attempt.id, status: VerificationStatus.PENDING },
      data: {
        status: outcome.attemptStatus,
        reviewedAt: now,
        reviewNote: parsedNote.data ?? null,
      },
    });
    if (attemptUpdate.count !== 1) throw new InvalidState();

    if (outcome.matchStatus !== MatchStatus.VERIFYING) {
      const matchUpdate = await tx.match.updateMany({
        where: { id: attempt.matchId, status: MatchStatus.VERIFYING },
        data: { status: outcome.matchStatus },
      });
      if (matchUpdate.count !== 1) throw new InvalidState();
    }

    if (outcome.lostReportStatus === ReportStatus.HANDOVER) {
      const lostReportUpdate = await tx.report.updateMany({
        where: {
          id: attempt.match.lostReportId,
          type: "LOST",
          status: ReportStatus.VERIFYING,
        },
        data: { status: ReportStatus.HANDOVER },
      });
      const foundReportUpdate = await tx.report.updateMany({
        where: {
          id: attempt.match.foundReportId,
          type: "FOUND",
          status: ReportStatus.VERIFYING,
        },
        data: { status: ReportStatus.HANDOVER },
      });
      if (lostReportUpdate.count !== 1 || foundReportUpdate.count !== 1) {
        throw new InvalidState();
      }
    } else if (outcome.foundReportStatus === ReportStatus.OPEN) {
      const foundReportUpdate = await tx.report.updateMany({
        where: {
          id: attempt.match.foundReportId,
          type: "FOUND",
          status: ReportStatus.VERIFYING,
        },
        data: { status: ReportStatus.OPEN },
      });
      if (foundReportUpdate.count !== 1) throw new InvalidState();

      const activeSuggestions = await tx.match.count({
        where: {
          lostReportId: attempt.match.lostReportId,
          status: MatchStatus.SUGGESTED,
          expiresAt: { gt: now },
        },
      });
      const lostReportUpdate = await tx.report.updateMany({
        where: {
          id: attempt.match.lostReportId,
          type: "LOST",
          status: ReportStatus.VERIFYING,
        },
        data: {
          status:
            activeSuggestions > 0 ? ReportStatus.MATCHED : ReportStatus.OPEN,
        },
      });
      if (lostReportUpdate.count !== 1) throw new InvalidState();
    }

    if (outcome.lostReportStatus === ReportStatus.HANDOVER) {
      await createHandover(tx, attempt.matchId, now);
    }

    await tx.notification.create({
      data: {
        userId: attempt.match.lostReport.reporterId,
        matchId: attempt.matchId,
        type:
          decision === "approve"
            ? NotificationType.ANSWERS_APPROVED
            : NotificationType.ANSWERS_REJECTED,
      },
    });

    return {
      id: attempt.id,
      matchId: attempt.matchId,
      attemptNo: attempt.attemptNo,
      status: outcome.attemptStatus,
      reviewedAt: now,
      reviewNote: parsedNote.data ?? null,
    };
  });
}

const finderReviewSelect = {
  id: true,
  reference: true,
  status: true,
  foundReport: {
    select: {
      reporterId: true,
      title: true,
      category: { select: { name: true } },
      verificationQuestions: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          position: true,
          prompt: true,
          expectedAnswerEnc: true,
        },
      },
    },
  },
  verificationAttempts: {
    orderBy: { attemptNo: "asc" },
    select: {
      id: true,
      attemptNo: true,
      status: true,
      submittedAt: true,
      reviewNote: true,
    },
  },
} satisfies Prisma.MatchSelect;

// Finder-only read. Owner answers and expected answers are decrypted only
// while the latest attempt is pending, the one state that needs them.
export async function getReviewForFinder(userId: string, matchId: string) {
  const match = await prisma.match.findFirst({
    where: { id: matchId, foundReport: { reporterId: userId } },
    select: finderReviewSelect,
  });
  if (!match) throw new NotFound();

  const attempts = match.verificationAttempts;
  const latest = attempts.at(-1) ?? null;
  const screenState = finderReviewScreenState(
    { status: match.status },
    attempts.map(({ attemptNo, status }) => ({ attemptNo, status })),
  );
  const pending = screenState === "review" && latest ? latest : null;

  const ownerAnswers = pending
    ? await prisma.verificationAnswer.findMany({
        where: { attemptId: pending.id },
        select: { questionId: true, answerEnc: true },
      })
    : [];
  const ownerAnswerByQuestion = new Map(
    ownerAnswers.map((answer) => [answer.questionId, answer.answerEnc]),
  );

  return {
    id: match.id,
    reference: match.reference,
    status: match.status,
    screenState,
    foundReport: {
      title: match.foundReport.title,
      categoryName: match.foundReport.category?.name ?? null,
    },
    questions: match.foundReport.verificationQuestions.map((question) => {
      const ownerEnc = pending
        ? ownerAnswerByQuestion.get(question.id)
        : undefined;
      return {
        id: question.id,
        position: question.position,
        prompt: question.prompt,
        ownerAnswer: ownerEnc ? decryptAnswer(ownerEnc) : null,
        expectedAnswer: pending
          ? decryptAnswer(question.expectedAnswerEnc)
          : null,
      };
    }),
    attempts: {
      used: attempts.length,
      left: attemptsLeft(attempts.length),
    },
    latestAttempt: latest
      ? {
          id: latest.id,
          attemptNo: latest.attemptNo,
          status: latest.status,
          submittedAt: latest.submittedAt,
          reviewNote: latest.reviewNote,
        }
      : null,
  };
}
