import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, decryptAnswerMock } = vi.hoisted(() => ({
  prismaMock: {
    match: { findFirst: vi.fn() },
    verificationAnswer: { findMany: vi.fn() },
  },
  decryptAnswerMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ prisma: prismaMock }));
vi.mock("@/lib/crypto/answers", () => ({
  decryptAnswer: decryptAnswerMock,
  encryptAnswer: vi.fn(),
}));

import { getReviewForFinder, NotFound } from "./verification";

const Q1 = "00000000-0000-4000-8000-000000000001";
const Q2 = "00000000-0000-4000-8000-000000000002";

function matchRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: "match-1",
    reference: "PHO-1234",
    status: "VERIFYING",
    foundReport: {
      reporterId: "finder-1",
      title: "A black smartphone",
      category: { name: "Phone" },
      verificationQuestions: [
        {
          id: Q1,
          position: 1,
          prompt: "Wallpaper?",
          expectedAnswerEnc: "enc-e1",
        },
        {
          id: Q2,
          position: 2,
          prompt: "Lock code?",
          expectedAnswerEnc: "enc-e2",
        },
      ],
    },
    verificationAttempts: [],
    ...overrides,
  };
}

const pendingAttempt = {
  id: "attempt-1",
  attemptNo: 1,
  status: "PENDING",
  submittedAt: new Date("2026-12-05T09:00:00.000Z"),
  reviewNote: null,
};

describe("getReviewForFinder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    decryptAnswerMock.mockImplementation((value: string) => `plain:${value}`);
  });

  it("scopes the lookup to the signed-in finder and throws NotFound otherwise", async () => {
    prismaMock.match.findFirst.mockResolvedValue(null);
    await expect(
      getReviewForFinder("someone-else", "match-1"),
    ).rejects.toBeInstanceOf(NotFound);
    expect(prismaMock.match.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "match-1", foundReport: { reporterId: "someone-else" } },
      }),
    );
  });

  it("returns prompts only and decrypts nothing when no answers are pending", async () => {
    prismaMock.match.findFirst.mockResolvedValue(matchRecord());
    const review = await getReviewForFinder("finder-1", "match-1");

    expect(review.screenState).toBe("waiting");
    expect(review.questions).toEqual([
      {
        id: Q1,
        position: 1,
        prompt: "Wallpaper?",
        ownerAnswer: null,
        expectedAnswer: null,
      },
      {
        id: Q2,
        position: 2,
        prompt: "Lock code?",
        ownerAnswer: null,
        expectedAnswer: null,
      },
    ]);
    expect(prismaMock.verificationAnswer.findMany).not.toHaveBeenCalled();
    expect(decryptAnswerMock).not.toHaveBeenCalled();
  });

  it("decrypts only the pending attempt's owner answers and the expected answers in review", async () => {
    prismaMock.match.findFirst.mockResolvedValue(
      matchRecord({ verificationAttempts: [pendingAttempt] }),
    );
    prismaMock.verificationAnswer.findMany.mockResolvedValue([
      { questionId: Q1, answerEnc: "owner-1" },
      { questionId: Q2, answerEnc: "owner-2" },
    ]);

    const review = await getReviewForFinder("finder-1", "match-1");

    expect(review.screenState).toBe("review");
    expect(prismaMock.verificationAnswer.findMany).toHaveBeenCalledWith({
      where: { attemptId: "attempt-1" },
      select: { questionId: true, answerEnc: true },
    });
    expect(review.questions[0]).toMatchObject({
      ownerAnswer: "plain:owner-1",
      expectedAnswer: "plain:enc-e1",
    });
    expect(review.questions[1]).toMatchObject({
      ownerAnswer: "plain:owner-2",
      expectedAnswer: "plain:enc-e2",
    });
  });

  it("never selects expected or owner answers in the match query", async () => {
    prismaMock.match.findFirst.mockResolvedValue(matchRecord());
    await getReviewForFinder("finder-1", "match-1");

    const select = prismaMock.match.findFirst.mock.calls[0][0].select;
    const attemptSelect = select.verificationAttempts.select;
    expect(attemptSelect).not.toHaveProperty("answers");
    expect(attemptSelect).not.toHaveProperty("verificationAnswers");
    expect(select.foundReport.select).not.toHaveProperty("description");
    expect(select.foundReport.select).not.toHaveProperty("identifiers");
    expect(select.foundReport.select).not.toHaveProperty(
      "reporterId",
      undefined,
    );
  });

  it("reports the rejected state with attempts left and the finder's note", async () => {
    prismaMock.match.findFirst.mockResolvedValue(
      matchRecord({
        verificationAttempts: [
          { ...pendingAttempt, status: "REJECTED", reviewNote: "Wrong colour" },
        ],
      }),
    );
    const review = await getReviewForFinder("finder-1", "match-1");

    expect(review.screenState).toBe("rejected");
    expect(review.attempts).toEqual({ used: 1, left: 2 });
    expect(review.latestAttempt?.reviewNote).toBe("Wrong colour");
    expect(prismaMock.verificationAnswer.findMany).not.toHaveBeenCalled();
  });

  it("reports approved and exhausted states without answers", async () => {
    prismaMock.match.findFirst.mockResolvedValueOnce(
      matchRecord({
        status: "VERIFIED",
        verificationAttempts: [{ ...pendingAttempt, status: "APPROVED" }],
      }),
    );
    expect((await getReviewForFinder("finder-1", "match-1")).screenState).toBe(
      "approved",
    );

    prismaMock.match.findFirst.mockResolvedValueOnce(
      matchRecord({
        status: "REJECTED",
        verificationAttempts: [1, 2, 3].map((attemptNo) => ({
          ...pendingAttempt,
          id: `attempt-${attemptNo}`,
          attemptNo,
          status: "REJECTED",
        })),
      }),
    );
    const exhausted = await getReviewForFinder("finder-1", "match-1");
    expect(exhausted.screenState).toBe("exhausted");
    expect(exhausted.attempts.left).toBe(0);
    expect(prismaMock.verificationAnswer.findMany).not.toHaveBeenCalled();
  });
});
