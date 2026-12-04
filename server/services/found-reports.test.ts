import { beforeEach, describe, expect, it, vi } from "vitest";

const { db, tx } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    category: { findUnique: vi.fn() },
    area: { findUnique: vi.fn() },
    report: {
      count: vi.fn(),
      create: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      updateMany: vi.fn(),
    },
    verificationQuestion: { deleteMany: vi.fn(), createMany: vi.fn() },
  };
  return {
    tx,
    db: {
      $transaction: vi.fn(),
      report: { findUnique: vi.fn() },
    },
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ prisma: db }));

import { encryptAnswer } from "@/lib/crypto/answers";
import {
  Forbidden,
  InvalidState,
  saveFoundDraft,
  submitFoundReport,
  ValidationFailed,
} from "./reports";

const reportId = "00000000-0000-4000-8000-000000000003";
const categoryId = "00000000-0000-4000-8000-000000000001";
const areaId = "00000000-0000-4000-8000-000000000002";
const owner = "finder-id";
const qset = [
  { position: 1, prompt: "What is on the screen?", answer: "blue flower" },
  { position: 2, prompt: "Any marks or scratches?", answer: "small scratch" },
];

function report(overrides: Record<string, unknown> = {}) {
  return {
    id: reportId,
    type: "FOUND",
    status: "DRAFT",
    reporterId: owner,
    categoryId,
    areaId,
    title: "A black smartphone",
    description: null,
    occurredOn: new Date("2020-11-14"),
    windowStart: 780,
    windowEnd: 900,
    locationRadiusM: 200,
    specificPlace: null,
    brand: null,
    color: null,
    distinguishingMarks: null,
    identifiers: null,
    privateNotes: null,
    itemLocation: "WITH_FINDER",
    itemLocationNote: null,
    submittedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    verificationQuestions: qset.map((q) => ({
      ...q,
      expectedAnswerEnc: encryptAnswer(q.answer),
    })),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("ANSWER_ENCRYPTION_KEY", Buffer.alloc(32, 7).toString("base64"));
  db.$transaction.mockImplementation((callback) => callback(tx));
  tx.category.findUnique.mockResolvedValue({ active: true });
  tx.area.findUnique.mockResolvedValue({ id: areaId });
  tx.report.count.mockResolvedValue(0);
  tx.$queryRaw.mockResolvedValue([]);
  tx.report.create.mockResolvedValue(report());
  tx.report.findUnique.mockResolvedValue(report());
  tx.report.findUniqueOrThrow.mockResolvedValue(report());
  tx.report.updateMany.mockResolvedValue({ count: 1 });
  tx.verificationQuestion.createMany.mockResolvedValue({ count: 2 });
});

describe("found report services", () => {
  it("encrypts expected answers before the repository receives them", async () => {
    await saveFoundDraft(owner, null, {
      categoryId,
      areaId,
      title: "A black smartphone",
      questions: qset,
    });
    const stored = tx.verificationQuestion.createMany.mock.calls[0][0].data;
    expect(stored[0].expectedAnswerEnc).not.toContain("blue flower");
    expect(stored[0].expectedAnswerEnc).toMatch(/^v1:/);
  });

  it("replaces the question set transactionally", async () => {
    await saveFoundDraft(owner, reportId, { questions: qset });
    expect(tx.verificationQuestion.deleteMany).toHaveBeenCalledWith({
      where: { reportId },
    });
    expect(db.$transaction).toHaveBeenCalledOnce();
  });

  it("enforces reporter ownership and DRAFT state", async () => {
    tx.report.findUnique.mockResolvedValueOnce(report({ reporterId: "other" }));
    await expect(saveFoundDraft(owner, reportId, {})).rejects.toBeInstanceOf(
      Forbidden,
    );
    tx.report.findUnique.mockResolvedValueOnce(report({ status: "OPEN" }));
    await expect(saveFoundDraft(owner, reportId, {})).rejects.toBeInstanceOf(
      InvalidState,
    );
  });

  it("rejects publishing a report missing required questions", async () => {
    tx.report.findUnique.mockResolvedValue(
      report({ verificationQuestions: [] }),
    );
    await expect(submitFoundReport(owner, reportId)).rejects.toBeInstanceOf(
      ValidationFailed,
    );
  });

  it("publishes a complete report by setting OPEN", async () => {
    await submitFoundReport(owner, reportId);
    expect(tx.report.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "OPEN",
          submittedAt: expect.any(Date),
        }),
      }),
    );
  });

  it("counts only found submissions so the lost-report limit is unaffected", async () => {
    tx.report.count.mockResolvedValue(4);

    await submitFoundReport(owner, reportId);

    expect(tx.report.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          reporterId: owner,
          type: "FOUND",
          status: { not: "DRAFT" },
        }),
      }),
    );
    expect(tx.report.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "OPEN" }),
      }),
    );
  });
});
