import { z } from "zod";

export const MAX_VERIFICATION_ATTEMPTS = 3;

export type VerificationAttemptStatus = "PENDING" | "APPROVED" | "REJECTED";

export type VerificationMatchStatus =
  | "SUGGESTED"
  | "DISMISSED"
  | "VERIFYING"
  | "VERIFIED"
  | "REJECTED"
  | "CLOSED"
  | "EXPIRED";

export type VerificationScreenState =
  | "form"
  | "waiting"
  | "approved"
  | "exhausted"
  | "redirectToMatch"
  | "notFound";

export interface VerificationMatchState {
  status: VerificationMatchStatus;
  isOwner: boolean;
}

export interface VerificationAttemptSummary {
  attemptNo: number;
  status: VerificationAttemptStatus;
}

export function attemptsLeft(used: number): number {
  return Math.max(0, MAX_VERIFICATION_ATTEMPTS - used);
}

export function attemptsBannerText(used: number): string {
  return `${attemptsLeft(used)} ATTEMPTS LEFT · ONLY THE FINDER SEES YOUR ANSWERS`;
}

const submittedAnswerSchema = z
  .object({
    questionId: z.string().uuid(),
    answer: z.string().trim().min(1).max(200),
  })
  .strict();

export function answersSchema(questionIds: readonly string[]) {
  const expectedIds = new Set(questionIds);

  return z.array(submittedAnswerSchema).superRefine((answers, context) => {
    if (answers.length !== questionIds.length) {
      context.addIssue({
        code: "custom",
        message: "Provide one answer for every question.",
      });
    }

    const seenIds = new Set<string>();
    answers.forEach((entry, index) => {
      if (!expectedIds.has(entry.questionId)) {
        context.addIssue({
          code: "custom",
          path: [index, "questionId"],
          message: "This question is not part of the verification.",
        });
      }
      if (seenIds.has(entry.questionId)) {
        context.addIssue({
          code: "custom",
          path: [index, "questionId"],
          message: "Answer each question once.",
        });
      }
      seenIds.add(entry.questionId);
    });

    questionIds.forEach((questionId) => {
      if (!seenIds.has(questionId)) {
        context.addIssue({
          code: "custom",
          message: "Provide one answer for every question.",
        });
      }
    });
  });
}

export function verificationScreenState(
  match: VerificationMatchState | null,
  attempts: readonly VerificationAttemptSummary[],
): VerificationScreenState {
  if (!match || !match.isOwner) return "notFound";

  const latestAttempt = attempts.reduce<VerificationAttemptSummary | null>(
    (latest, attempt) =>
      !latest || attempt.attemptNo > latest.attemptNo ? attempt : latest,
    null,
  );

  switch (match.status) {
    case "SUGGESTED":
      return "redirectToMatch";
    case "VERIFYING":
      if (latestAttempt?.status === "PENDING") return "waiting";
      if (latestAttempt && latestAttempt.status !== "REJECTED") {
        return "notFound";
      }
      return attemptsLeft(attempts.length) > 0 ? "form" : "notFound";
    case "VERIFIED":
      return latestAttempt?.status === "APPROVED" ? "approved" : "notFound";
    case "REJECTED":
      return attempts.length >= MAX_VERIFICATION_ATTEMPTS &&
        latestAttempt?.status === "REJECTED"
        ? "exhausted"
        : "notFound";
    case "DISMISSED":
    case "CLOSED":
    case "EXPIRED":
      return "notFound";
  }
}

export type ReviewDecision = "approve" | "reject";

export interface ReviewOutcome {
  attemptStatus: "APPROVED" | "REJECTED";
  matchStatus: "VERIFIED" | "VERIFYING" | "REJECTED";
  lostReportStatus: "HANDOVER" | "UNCHANGED" | "RECOMPUTE";
  foundReportStatus: "HANDOVER" | "UNCHANGED" | "OPEN";
}

export function reviewOutcome({
  attemptNo,
  decision,
}: {
  attemptNo: number;
  decision: ReviewDecision;
}): ReviewOutcome {
  if (
    !Number.isInteger(attemptNo) ||
    attemptNo < 1 ||
    attemptNo > MAX_VERIFICATION_ATTEMPTS
  ) {
    throw new RangeError("Attempt number must be between 1 and 3.");
  }

  if (decision === "approve") {
    return {
      attemptStatus: "APPROVED",
      matchStatus: "VERIFIED",
      lostReportStatus: "HANDOVER",
      foundReportStatus: "HANDOVER",
    };
  }

  if (attemptNo === MAX_VERIFICATION_ATTEMPTS) {
    return {
      attemptStatus: "REJECTED",
      matchStatus: "REJECTED",
      lostReportStatus: "RECOMPUTE",
      foundReportStatus: "OPEN",
    };
  }

  return {
    attemptStatus: "REJECTED",
    matchStatus: "VERIFYING",
    lostReportStatus: "UNCHANGED",
    foundReportStatus: "UNCHANGED",
  };
}

export const reviewNoteSchema = z.string().trim().max(200).optional();

export type FinderReviewScreenState =
  "waiting" | "review" | "rejected" | "approved" | "exhausted" | "notFound";

// What the finder sees on the review page, computed from the match status and
// the attempts so far. Expected answers are needed only in the "review" state.
export function finderReviewScreenState(
  match: { status: VerificationMatchStatus } | null,
  attempts: readonly VerificationAttemptSummary[],
): FinderReviewScreenState {
  if (!match) return "notFound";

  const latestAttempt = attempts.reduce<VerificationAttemptSummary | null>(
    (latest, attempt) =>
      !latest || attempt.attemptNo > latest.attemptNo ? attempt : latest,
    null,
  );

  switch (match.status) {
    case "VERIFYING":
      if (latestAttempt?.status === "PENDING") return "review";
      if (latestAttempt?.status === "REJECTED") return "rejected";
      return "waiting";
    case "VERIFIED":
      return "approved";
    case "REJECTED":
      return "exhausted";
    default:
      return "notFound";
  }
}
