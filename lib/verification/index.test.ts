import { describe, expect, it } from "vitest";

import {
  answersSchema,
  attemptsBannerText,
  attemptsLeft,
  reviewNoteSchema,
  reviewOutcome,
  verificationScreenState,
  type VerificationAttemptSummary,
  type VerificationMatchState,
} from "./index";

const questionIds = [
  "00000000-0000-4000-8000-000000000001",
  "00000000-0000-4000-8000-000000000002",
];

describe("verification attempts", () => {
  it.each([
    [0, 3],
    [1, 2],
    [2, 1],
    [3, 0],
    [4, 0],
  ])("returns %i used attempts as %i attempts left", (used, left) => {
    expect(attemptsLeft(used)).toBe(left);
  });

  it.each([
    [0, "3 ATTEMPTS LEFT · ONLY THE FINDER SEES YOUR ANSWERS"],
    [2, "1 ATTEMPTS LEFT · ONLY THE FINDER SEES YOUR ANSWERS"],
    [3, "0 ATTEMPTS LEFT · ONLY THE FINDER SEES YOUR ANSWERS"],
  ])("formats the attempts banner for %i used", (used, text) => {
    expect(attemptsBannerText(used)).toBe(text);
  });
});

describe("answersSchema", () => {
  const validAnswers = [
    { questionId: questionIds[0], answer: "  Mount Kenya  " },
    { questionId: questionIds[1], answer: "  Small scratch  " },
  ];

  it("requires one answer per question and trims answers", () => {
    expect(answersSchema(questionIds).parse(validAnswers)).toEqual([
      { questionId: questionIds[0], answer: "Mount Kenya" },
      { questionId: questionIds[1], answer: "Small scratch" },
    ]);
  });

  it.each([
    [
      "whitespace-only answer",
      [{ questionId: questionIds[0], answer: "   " }, validAnswers[1]],
    ],
    [
      "answer over 200 characters",
      [
        { questionId: questionIds[0], answer: "a".repeat(201) },
        validAnswers[1],
      ],
    ],
    [
      "duplicate question id",
      [validAnswers[0], { questionId: questionIds[0], answer: "second" }],
    ],
    ["missing question", [validAnswers[0]]],
    [
      "extra question",
      [
        ...validAnswers,
        { questionId: "00000000-0000-4000-8000-000000000003", answer: "extra" },
      ],
    ],
  ])("rejects %s", (_name, answers) => {
    expect(answersSchema(questionIds).safeParse(answers).success).toBe(false);
  });

  it("accepts exactly 200 characters", () => {
    expect(
      answersSchema(questionIds).safeParse([
        { questionId: questionIds[0], answer: "a".repeat(200) },
        validAnswers[1],
      ]).success,
    ).toBe(true);
  });

  it("rejects extra fields on an answer", () => {
    expect(
      answersSchema(questionIds).safeParse([
        { ...validAnswers[0], private: "unexpected" },
        validAnswers[1],
      ]).success,
    ).toBe(false);
  });
});

describe("verificationScreenState", () => {
  const ownerMatch = (
    status: VerificationMatchState["status"],
    isOwner = true,
  ): VerificationMatchState => ({ status, isOwner });
  const attempt = (
    attemptNo: number,
    status: VerificationAttemptSummary["status"],
  ): VerificationAttemptSummary => ({ attemptNo, status });

  it.each([
    ["no attempt yet", ownerMatch("VERIFYING"), [], "form"],
    [
      "rejected attempt with attempts left",
      ownerMatch("VERIFYING"),
      [attempt(1, "REJECTED")],
      "form",
    ],
    [
      "pending attempt",
      ownerMatch("VERIFYING"),
      [attempt(1, "PENDING")],
      "waiting",
    ],
    [
      "approved attempt",
      ownerMatch("VERIFIED"),
      [attempt(1, "APPROVED")],
      "approved",
    ],
    [
      "third rejected attempt",
      ownerMatch("REJECTED"),
      [attempt(1, "REJECTED"), attempt(2, "REJECTED"), attempt(3, "REJECTED")],
      "exhausted",
    ],
    ["suggested match", ownerMatch("SUGGESTED"), [], "redirectToMatch"],
    ["dismissed match", ownerMatch("DISMISSED"), [], "notFound"],
    ["expired match", ownerMatch("EXPIRED"), [], "notFound"],
    ["closed match", ownerMatch("CLOSED"), [], "notFound"],
    ["another user's match", ownerMatch("VERIFYING", false), [], "notFound"],
    ["missing match", null, [], "notFound"],
  ] as const)("maps %s to %s", (_name, match, attempts, expected) => {
    expect(verificationScreenState(match, attempts)).toBe(expected);
  });

  it("uses the highest attempt number as the latest attempt", () => {
    expect(
      verificationScreenState(ownerMatch("VERIFYING"), [
        attempt(2, "REJECTED"),
        attempt(1, "PENDING"),
      ]),
    ).toBe("form");
  });
});

describe("reviewOutcome", () => {
  it.each([
    [
      1,
      "approve",
      {
        attemptStatus: "APPROVED",
        matchStatus: "VERIFIED",
        lostReportStatus: "HANDOVER",
        foundReportStatus: "HANDOVER",
      },
    ],
    [
      1,
      "reject",
      {
        attemptStatus: "REJECTED",
        matchStatus: "VERIFYING",
        lostReportStatus: "UNCHANGED",
        foundReportStatus: "UNCHANGED",
      },
    ],
    [
      2,
      "reject",
      {
        attemptStatus: "REJECTED",
        matchStatus: "VERIFYING",
        lostReportStatus: "UNCHANGED",
        foundReportStatus: "UNCHANGED",
      },
    ],
    [
      3,
      "reject",
      {
        attemptStatus: "REJECTED",
        matchStatus: "REJECTED",
        lostReportStatus: "RECOMPUTE",
        foundReportStatus: "OPEN",
      },
    ],
  ] as const)("maps attempt %i and %s", (attemptNo, decision, expected) => {
    expect(reviewOutcome({ attemptNo, decision })).toEqual(expected);
  });

  it.each([0, 4, 1.5])("rejects invalid attempt number %s", (attemptNo) => {
    expect(() => reviewOutcome({ attemptNo, decision: "reject" })).toThrow(
      RangeError,
    );
  });
});

describe("reviewNoteSchema", () => {
  it("accepts an omitted note and trims supplied notes", () => {
    expect(reviewNoteSchema.parse(undefined)).toBeUndefined();
    expect(reviewNoteSchema.parse("  Not enough detail  ")).toBe(
      "Not enough detail",
    );
  });

  it("accepts 200 characters and rejects 201", () => {
    expect(reviewNoteSchema.safeParse("n".repeat(200)).success).toBe(true);
    expect(reviewNoteSchema.safeParse("n".repeat(201)).success).toBe(false);
  });
});
