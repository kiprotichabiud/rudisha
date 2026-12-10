import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, txMock, encryptAnswerMock, createHandoverMock } =
  vi.hoisted(() => {
    const tx = {
      match: {
        findFirst: vi.fn(),
        updateMany: vi.fn(),
        count: vi.fn(),
      },
      verificationAttempt: {
        create: vi.fn(),
        findFirst: vi.fn(),
        updateMany: vi.fn(),
      },
      verificationAnswer: { createMany: vi.fn() },
      report: { updateMany: vi.fn() },
      notification: { create: vi.fn() },
    };

    return {
      txMock: tx,
      prismaMock: {
        $transaction: vi.fn(),
        match: { findFirst: vi.fn() },
      },
      encryptAnswerMock: vi.fn(),
      createHandoverMock: vi.fn(),
    };
  });

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ prisma: prismaMock }));
vi.mock("@/lib/crypto/answers", () => ({ encryptAnswer: encryptAnswerMock }));
vi.mock("@/server/services/handover", () => ({
  createHandover: createHandoverMock,
}));

import {
  getVerificationForOwner,
  InvalidState,
  NotFound,
  reviewAttempt,
  submitAnswers,
  ValidationFailed,
} from "./verification";

const ids = {
  owner: "owner-1",
  finder: "finder-1",
  match: "match-1",
  attempt: "attempt-1",
  lostReport: "lost-report-1",
  foundReport: "found-report-1",
  question1: "00000000-0000-4000-8000-000000000001",
  question2: "00000000-0000-4000-8000-000000000002",
};
const submittedAt = new Date("2026-12-05T09:00:00.000Z");

function ownerVerificationRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: ids.match,
    reference: "PHO-1234",
    status: "VERIFYING",
    foundReport: {
      title: "A black smartphone",
      occurredOn: new Date("2026-12-03T00:00:00.000Z"),
      category: { name: "Phone", slug: "phone" },
      area: { name: "Westlands" },
      verificationQuestions: [
        { id: ids.question1, position: 1, prompt: "What is on the screen?" },
        { id: ids.question2, position: 2, prompt: "Any marks or scratches?" },
      ],
      expectedAnswerEnc: "PRIVATE EXPECTED ANSWER",
      description: "PRIVATE FOUND DESCRIPTION",
      identifiers: "PRIVATE IDENTIFIER",
      photos: [{ id: "private-photo" }],
      reporter: { id: ids.finder, email: "finder@example.invalid" },
    },
    verificationAttempts: [],
    lostReport: { reporterId: ids.owner },
    ...overrides,
  };
}

function submissionMatch(overrides: Record<string, unknown> = {}) {
  return {
    id: ids.match,
    status: "VERIFYING",
    foundReport: {
      reporterId: ids.finder,
      verificationQuestions: [{ id: ids.question1 }, { id: ids.question2 }],
    },
    _count: { verificationAttempts: 0 },
    verificationAttempts: [],
    ...overrides,
  };
}

function reviewContext(
  overrides: {
    attempt?: Record<string, unknown>;
    match?: Record<string, unknown>;
    lostReport?: Record<string, unknown>;
    foundReport?: Record<string, unknown>;
  } = {},
) {
  return {
    id: ids.attempt,
    matchId: ids.match,
    attemptNo: 1,
    status: "PENDING",
    ...overrides.attempt,
    match: {
      id: ids.match,
      status: "VERIFYING",
      lostReportId: ids.lostReport,
      foundReportId: ids.foundReport,
      ...overrides.match,
      lostReport: {
        reporterId: ids.owner,
        status: "VERIFYING",
        ...overrides.lostReport,
      },
      foundReport: {
        reporterId: ids.finder,
        status: "VERIFYING",
        ...overrides.foundReport,
      },
    },
  };
}

const answers = [
  { questionId: ids.question1, answer: "blue flower" },
  { questionId: ids.question2, answer: "small scratch" },
];

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation(
    async (callback: (tx: typeof txMock) => unknown) => callback(txMock),
  );
  prismaMock.match.findFirst.mockResolvedValue(ownerVerificationRecord());
  txMock.match.findFirst.mockResolvedValue(submissionMatch());
  txMock.match.updateMany.mockResolvedValue({ count: 1 });
  txMock.match.count.mockResolvedValue(0);
  txMock.verificationAttempt.create.mockResolvedValue({
    id: ids.attempt,
    attemptNo: 1,
    status: "PENDING",
    submittedAt,
  });
  txMock.verificationAttempt.findFirst.mockResolvedValue(reviewContext());
  txMock.verificationAttempt.updateMany.mockResolvedValue({ count: 1 });
  txMock.verificationAnswer.createMany.mockResolvedValue({ count: 2 });
  txMock.report.updateMany.mockResolvedValue({ count: 1 });
  txMock.notification.create.mockResolvedValue({ id: "notification-1" });
  encryptAnswerMock.mockReturnValue("v1:encrypted-answer");
});

describe("getVerificationForOwner", () => {
  it("returns the public found fields, prompts, attempt summary, and state", async () => {
    prismaMock.match.findFirst.mockResolvedValue(
      ownerVerificationRecord({
        verificationAttempts: [
          {
            attemptNo: 1,
            status: "REJECTED",
            submittedAt,
            reviewNote: "Try describing one more detail.",
            answers: [{ answerEnc: "PRIVATE SUBMITTED ANSWER" }],
          },
        ],
      }),
    );

    const result = await getVerificationForOwner(ids.owner, ids.match);

    expect(result).toMatchObject({
      id: ids.match,
      reference: "PHO-1234",
      status: "VERIFYING",
      foundReport: {
        title: "A black smartphone",
        category: { name: "Phone", slug: "phone" },
        area: { name: "Westlands" },
      },
      questions: [
        { id: ids.question1, position: 1, prompt: "What is on the screen?" },
        { id: ids.question2, position: 2, prompt: "Any marks or scratches?" },
      ],
      attemptsUsed: 1,
      latestAttempt: {
        status: "REJECTED",
        attemptNo: 1,
        submittedAt,
        reviewNote: "Try describing one more detail.",
      },
      screenState: "form",
    });
    const returned = JSON.stringify(result);
    for (const privateValue of [
      "PRIVATE EXPECTED ANSWER",
      "PRIVATE SUBMITTED ANSWER",
      "PRIVATE FOUND DESCRIPTION",
      "PRIVATE IDENTIFIER",
      "private-photo",
      "finder@example.invalid",
      ids.finder,
    ]) {
      expect(returned).not.toContain(privateValue);
    }
  });

  it("uses an explicit select with no expected answer, submitted answer, or private found fields", async () => {
    await getVerificationForOwner(ids.owner, ids.match);

    const query = prismaMock.match.findFirst.mock.calls[0][0];
    expect(query.where).toEqual({
      id: ids.match,
      lostReport: { reporterId: ids.owner },
    });
    const selected = JSON.stringify(query.select);
    for (const forbiddenField of [
      "expectedAnswerEnc",
      "verificationAnswers",
      "answers",
      "photos",
      "description",
      "identifiers",
      "reporterId",
      "email",
      "brand",
      "color",
      "distinguishingMarks",
    ]) {
      expect(selected).not.toContain(forbiddenField);
    }
  });

  it.each([
    ["another owner", "someone-else"],
    ["the finder", ids.finder],
  ])("returns not-found for %s", async (_case, userId) => {
    prismaMock.match.findFirst.mockResolvedValue(null);
    await expect(
      getVerificationForOwner(userId, ids.match),
    ).rejects.toBeInstanceOf(NotFound);
  });
});

describe("submitAnswers", () => {
  it("creates one attempt, encrypted answers, and a finder notification in one transaction", async () => {
    txMock.match.findFirst.mockResolvedValue(
      submissionMatch({ _count: { verificationAttempts: 1 } }),
    );
    txMock.verificationAttempt.create.mockResolvedValue({
      id: ids.attempt,
      attemptNo: 2,
      status: "PENDING",
      submittedAt,
    });

    const result = await submitAnswers(ids.owner, ids.match, answers);

    expect(prismaMock.$transaction).toHaveBeenCalledOnce();
    expect(txMock.verificationAttempt.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ matchId: ids.match, attemptNo: 2 }),
      }),
    );
    expect(encryptAnswerMock.mock.calls).toEqual([
      ["blue flower"],
      ["small scratch"],
    ]);
    expect(txMock.verificationAnswer.createMany).toHaveBeenCalledWith({
      data: [
        {
          attemptId: ids.attempt,
          questionId: ids.question1,
          answerEnc: "v1:encrypted-answer",
        },
        {
          attemptId: ids.attempt,
          questionId: ids.question2,
          answerEnc: "v1:encrypted-answer",
        },
      ],
    });
    expect(txMock.notification.create).toHaveBeenCalledWith({
      data: {
        userId: ids.finder,
        matchId: ids.match,
        type: "ANSWERS_SUBMITTED",
      },
    });
    expect(result).toEqual({
      id: ids.attempt,
      attemptNo: 2,
      status: "PENDING",
      submittedAt,
    });
  });

  it("does not send plaintext answers to repository calls or logs", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await submitAnswers(ids.owner, ids.match, answers);

    const repositoryCalls = JSON.stringify([
      txMock.verificationAttempt.create.mock.calls,
      txMock.verificationAnswer.createMany.mock.calls,
      txMock.notification.create.mock.calls,
    ]);
    expect(repositoryCalls).not.toContain("blue flower");
    expect(repositoryCalls).not.toContain("small scratch");
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();

    log.mockRestore();
    warn.mockRestore();
    error.mockRestore();
  });

  it("refuses a fourth attempt", async () => {
    txMock.match.findFirst.mockResolvedValue(
      submissionMatch({ _count: { verificationAttempts: 3 } }),
    );

    await expect(submitAnswers(ids.owner, ids.match, answers)).rejects.toThrow(
      "You have used all three attempts.",
    );
    expect(txMock.verificationAttempt.create).not.toHaveBeenCalled();
    expect(encryptAnswerMock).not.toHaveBeenCalled();
  });

  it("refuses another submission while one is pending", async () => {
    txMock.match.findFirst.mockResolvedValue(
      submissionMatch({
        verificationAttempts: [{ id: ids.attempt }],
      }),
    );

    await expect(submitAnswers(ids.owner, ids.match, answers)).rejects.toThrow(
      "Your answers are already with the finder.",
    );
    expect(txMock.verificationAttempt.create).not.toHaveBeenCalled();
  });

  it.each([
    [
      "wrong question id",
      [
        {
          questionId: "00000000-0000-4000-8000-000000000003",
          answer: "answer",
        },
        answers[1],
      ],
    ],
    ["missing question id", [answers[0]]],
  ])("refuses answers with a %s", async (_case, invalidAnswers) => {
    await expect(
      submitAnswers(ids.owner, ids.match, invalidAnswers),
    ).rejects.toBeInstanceOf(ValidationFailed);
    expect(txMock.verificationAttempt.create).not.toHaveBeenCalled();
    expect(txMock.verificationAnswer.createMany).not.toHaveBeenCalled();
  });

  it("refuses a match that is not VERIFYING", async () => {
    txMock.match.findFirst.mockResolvedValue(
      submissionMatch({ status: "SUGGESTED" }),
    );

    await expect(submitAnswers(ids.owner, ids.match, answers)).rejects.toThrow(
      InvalidState,
    );
    expect(txMock.verificationAttempt.create).not.toHaveBeenCalled();
  });

  it("maps a uniqueness race to the pending-attempt message", async () => {
    prismaMock.$transaction.mockRejectedValueOnce({ code: "P2002" });

    await expect(submitAnswers(ids.owner, ids.match, answers)).rejects.toThrow(
      "Your answers are already with the finder.",
    );
  });
});

describe("reviewAttempt", () => {
  it("approves the attempt and moves the match and both reports to HANDOVER", async () => {
    const result = await reviewAttempt(
      ids.finder,
      ids.attempt,
      "approve",
      "  Looks right  ",
    );

    expect(txMock.verificationAttempt.updateMany).toHaveBeenCalledWith({
      where: { id: ids.attempt, status: "PENDING" },
      data: {
        status: "APPROVED",
        reviewedAt: expect.any(Date),
        reviewNote: "Looks right",
      },
    });
    expect(txMock.match.updateMany).toHaveBeenCalledWith({
      where: { id: ids.match, status: "VERIFYING" },
      data: { status: "VERIFIED" },
    });
    expect(txMock.report.updateMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { id: ids.lostReport, type: "LOST", status: "VERIFYING" },
        data: { status: "HANDOVER" },
      }),
    );
    expect(createHandoverMock).toHaveBeenCalledWith(
      txMock,
      ids.match,
      expect.any(Date),
    );
    expect(txMock.report.updateMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { id: ids.foundReport, type: "FOUND", status: "VERIFYING" },
        data: { status: "HANDOVER" },
      }),
    );
    expect(txMock.notification.create).toHaveBeenCalledWith({
      data: {
        userId: ids.owner,
        matchId: ids.match,
        type: "ANSWERS_APPROVED",
      },
    });
    expect(result).toMatchObject({
      status: "APPROVED",
      reviewNote: "Looks right",
    });
    expect(prismaMock.$transaction).toHaveBeenCalledOnce();
  });

  it("rolls back approval if creating the handover fails", async () => {
    const failure = new Error("handover insert failed");
    createHandoverMock.mockRejectedValueOnce(failure);

    await expect(
      reviewAttempt(ids.finder, ids.attempt, "approve"),
    ).rejects.toBe(failure);

    expect(prismaMock.$transaction).toHaveBeenCalledOnce();
    expect(createHandoverMock).toHaveBeenCalledOnce();
    expect(txMock.notification.create).not.toHaveBeenCalled();
  });

  it.each([1, 2])(
    "rejects attempt %i while leaving the match and reports unchanged",
    async (attemptNo) => {
      txMock.verificationAttempt.findFirst.mockResolvedValue(
        reviewContext({ attempt: { attemptNo } }),
      );

      await reviewAttempt(ids.finder, ids.attempt, "reject");

      expect(txMock.verificationAttempt.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: "REJECTED",
            reviewNote: null,
          }),
        }),
      );
      expect(txMock.match.updateMany).not.toHaveBeenCalled();
      expect(txMock.report.updateMany).not.toHaveBeenCalled();
      expect(txMock.notification.create).toHaveBeenCalledWith({
        data: {
          userId: ids.owner,
          matchId: ids.match,
          type: "ANSWERS_REJECTED",
        },
      });
    },
  );

  it.each([
    [0, "OPEN"],
    [2, "MATCHED"],
  ])(
    "on the third rejection reopens the found report and recomputes lost status",
    async (suggestions, lostStatus) => {
      txMock.verificationAttempt.findFirst.mockResolvedValue(
        reviewContext({ attempt: { attemptNo: 3 } }),
      );
      txMock.match.count.mockResolvedValue(suggestions);

      await reviewAttempt(ids.finder, ids.attempt, "reject");

      expect(txMock.match.updateMany).toHaveBeenCalledWith({
        where: { id: ids.match, status: "VERIFYING" },
        data: { status: "REJECTED" },
      });
      expect(txMock.report.updateMany).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          where: { id: ids.foundReport, type: "FOUND", status: "VERIFYING" },
          data: { status: "OPEN" },
        }),
      );
      expect(txMock.report.updateMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          where: { id: ids.lostReport, type: "LOST", status: "VERIFYING" },
          data: { status: lostStatus },
        }),
      );
      expect(txMock.notification.create).toHaveBeenCalledWith({
        data: {
          userId: ids.owner,
          matchId: ids.match,
          type: "ANSWERS_REJECTED",
        },
      });
    },
  );

  it("returns not-found to a non-finder", async () => {
    await expect(
      reviewAttempt("another-user", ids.attempt, "approve"),
    ).rejects.toBeInstanceOf(NotFound);
    expect(txMock.verificationAttempt.updateMany).not.toHaveBeenCalled();
  });

  it("refuses an attempt that is no longer pending", async () => {
    txMock.verificationAttempt.findFirst.mockResolvedValue(
      reviewContext({ attempt: { status: "REJECTED" } }),
    );

    await expect(
      reviewAttempt(ids.finder, ids.attempt, "approve"),
    ).rejects.toBeInstanceOf(InvalidState);
    expect(txMock.verificationAttempt.updateMany).not.toHaveBeenCalled();
  });

  it("does not accept a review note longer than 200 characters", async () => {
    await expect(
      reviewAttempt(ids.finder, ids.attempt, "reject", "n".repeat(201)),
    ).rejects.toBeInstanceOf(ValidationFailed);
    expect(txMock.verificationAttempt.updateMany).not.toHaveBeenCalled();
  });
});
