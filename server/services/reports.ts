import "server-only";

import { Prisma, ReportStatus } from "@/generated/prisma/client";
import { z } from "zod";

import { prisma } from "@/server/db/client";
import {
  lostDraftSchema,
  readyLostReportSchema,
  type LostDraftData,
} from "@/lib/validation/report-lost";
import {
  foundDraftSchema,
  readyFoundReportSchema,
  type FoundDraftData,
} from "@/lib/validation/report-found";
import { decryptAnswer, encryptAnswer } from "@/lib/crypto/answers";

export class NotFound extends Error {
  constructor() {
    super("Report not found.");
    this.name = "NotFound";
  }
}

export class Forbidden extends Error {
  constructor() {
    super("You cannot access this report.");
    this.name = "Forbidden";
  }
}

export class InvalidState extends Error {
  constructor(message = "This report can no longer be changed.") {
    super(message);
    this.name = "InvalidState";
  }
}

export class ValidationFailed extends Error {
  readonly issues: z.ZodIssue[];

  constructor(issues: z.ZodIssue[]) {
    super("Report details need attention.");
    this.name = "ValidationFailed";
    this.issues = issues;
  }
}

export const REPORT_SUBMISSION_LIMIT_MESSAGE =
  "You've filed a lot of reports today. Try again tomorrow.";

export class ReportSubmissionLimitReached extends Error {
  constructor() {
    super(REPORT_SUBMISSION_LIMIT_MESSAGE);
    this.name = "ReportSubmissionLimitReached";
  }
}

const REPORT_SUBMISSION_LIMIT = 5;
const REPORT_SUBMISSION_WINDOW_MS = 24 * 60 * 60 * 1000;

async function enforceSubmissionLimit(
  tx: Prisma.TransactionClient,
  userId: string,
  type: "LOST" | "FOUND",
  now: Date,
) {
  // pg_advisory_xact_lock returns void, which the Prisma adapter cannot
  // deserialize (P2010). The text cast gives it a readable column.
  await tx.$queryRaw`
    SELECT pg_advisory_xact_lock(hashtext(${userId}), hashtext(${type}))::text AS locked
  `;

  const submittedSince = new Date(now.getTime() - REPORT_SUBMISSION_WINDOW_MS);
  const submittedCount = await tx.report.count({
    where: {
      reporterId: userId,
      type,
      status: { not: ReportStatus.DRAFT },
      submittedAt: { gte: submittedSince, lte: now },
    },
  });

  if (submittedCount >= REPORT_SUBMISSION_LIMIT) {
    throw new ReportSubmissionLimitReached();
  }
}

export async function listActiveLostCategories() {
  return prisma.category.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    select: { id: true, slug: true, name: true },
  });
}

export async function listLostReportAreas() {
  return prisma.area.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true },
  });
}

const reportSelect = {
  id: true,
  type: true,
  status: true,
  reporterId: true,
  categoryId: true,
  areaId: true,
  title: true,
  description: true,
  occurredOn: true,
  windowStart: true,
  windowEnd: true,
  locationRadiusM: true,
  specificPlace: true,
  brand: true,
  color: true,
  distinguishingMarks: true,
  identifiers: true,
  privateNotes: true,
  submittedAt: true,
  createdAt: true,
  updatedAt: true,
  itemLocation: true,
  itemLocationNote: true,
} satisfies Prisma.ReportSelect;

function parseDraft(value: unknown): LostDraftData {
  const parsed = lostDraftSchema.safeParse(value);
  if (!parsed.success) throw new ValidationFailed(parsed.error.issues);
  return parsed.data;
}

async function validateReferences(
  tx: Prisma.TransactionClient,
  data: Pick<LostDraftData, "categoryId" | "areaId">,
) {
  if (data.categoryId) {
    const category = await tx.category.findUnique({
      where: { id: data.categoryId },
      select: { active: true },
    });
    if (!category?.active) {
      throw new ValidationFailed([
        {
          code: "custom",
          path: ["categoryId"],
          message: "Choose an active category.",
        },
      ]);
    }
  }
  if (data.areaId) {
    const area = await tx.area.findUnique({
      where: { id: data.areaId },
      select: { id: true },
    });
    if (!area) {
      throw new ValidationFailed([
        { code: "custom", path: ["areaId"], message: "Choose a valid area." },
      ]);
    }
  }
}

function asPrismaData(
  data: LostDraftData,
): Omit<Prisma.ReportUncheckedCreateInput, "reporterId"> {
  return {
    type: "LOST" as const,
    ...(data.categoryId !== undefined && { categoryId: data.categoryId }),
    ...(data.title !== undefined && { title: data.title }),
    ...(data.description !== undefined && { description: data.description }),
    ...(data.areaId !== undefined && { areaId: data.areaId }),
    ...(data.occurredOn !== undefined && { occurredOn: data.occurredOn }),
    ...(data.windowStart !== undefined && { windowStart: data.windowStart }),
    ...(data.windowEnd !== undefined && { windowEnd: data.windowEnd }),
    ...(data.locationRadiusM !== undefined && {
      locationRadiusM: data.locationRadiusM,
    }),
    ...(data.specificPlace !== undefined && {
      specificPlace: data.specificPlace,
    }),
    ...(data.brand !== undefined && { brand: data.brand }),
    ...(data.color !== undefined && { color: data.color }),
    ...(data.distinguishingMarks !== undefined && {
      distinguishingMarks: data.distinguishingMarks,
    }),
    ...(data.identifiers !== undefined && { identifiers: data.identifiers }),
    ...(data.privateNotes !== undefined && { privateNotes: data.privateNotes }),
  };
}

export async function saveLostDraft(
  userId: string,
  reportId: string | null,
  partialData: unknown,
) {
  const data = parseDraft(partialData);

  return prisma.$transaction(async (tx) => {
    if (reportId === null) {
      await validateReferences(tx, data);
      return tx.report.create({
        data: { ...asPrismaData(data), reporterId: userId },
        select: reportSelect,
      });
    }

    const report = await tx.report.findUnique({
      where: { id: reportId },
      select: { id: true, reporterId: true, status: true, type: true },
    });
    if (!report) throw new NotFound();
    if (report.reporterId !== userId) throw new Forbidden();
    if (report.type !== "LOST" || report.status !== ReportStatus.DRAFT) {
      throw new InvalidState();
    }
    await validateReferences(tx, data);

    const updated = await tx.report.updateMany({
      where: {
        id: reportId,
        reporterId: userId,
        type: "LOST",
        status: ReportStatus.DRAFT,
      },
      data: asPrismaData(data) as Prisma.ReportUncheckedUpdateInput,
    });
    if (updated.count !== 1) throw new InvalidState();
    return tx.report.findUniqueOrThrow({
      where: { id: reportId },
      select: reportSelect,
    });
  });
}

export async function getOwnDraft(userId: string, reportId: string) {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    select: reportSelect,
  });
  if (!report || report.type !== "LOST") throw new NotFound();
  if (report.reporterId !== userId) throw new Forbidden();
  if (report.status !== ReportStatus.DRAFT) throw new InvalidState();
  return report;
}

export async function submitLostReport(userId: string, reportId: string) {
  return prisma.$transaction(async (tx) => {
    const report = await tx.report.findUnique({
      where: { id: reportId },
      select: reportSelect,
    });
    if (!report || report.type !== "LOST") throw new NotFound();
    if (report.reporterId !== userId) throw new Forbidden();
    if (report.status !== ReportStatus.DRAFT) throw new InvalidState();

    const parsed = readyLostReportSchema.safeParse(report);
    if (!parsed.success) throw new ValidationFailed(parsed.error.issues);
    await validateReferences(tx, parsed.data);
    const submittedAt = new Date();
    await enforceSubmissionLimit(tx, userId, "LOST", submittedAt);

    const updated = await tx.report.updateMany({
      where: {
        id: reportId,
        reporterId: userId,
        type: "LOST",
        status: "DRAFT",
      },
      data: { status: "OPEN", submittedAt },
    });
    if (updated.count !== 1) throw new InvalidState();

    return tx.report.findUniqueOrThrow({
      where: { id: reportId },
      select: reportSelect,
    });
  });
}

function parseFoundDraft(value: unknown): FoundDraftData {
  const parsed = foundDraftSchema.safeParse(value);
  if (!parsed.success) throw new ValidationFailed(parsed.error.issues);
  return parsed.data;
}

function foundPrismaData(data: FoundDraftData) {
  return {
    type: "FOUND" as const,
    ...(data.categoryId !== undefined && { categoryId: data.categoryId }),
    ...(data.title !== undefined && { title: data.title }),
    ...(data.description !== undefined && { description: data.description }),
    ...(data.areaId !== undefined && { areaId: data.areaId }),
    ...(data.occurredOn !== undefined && { occurredOn: data.occurredOn }),
    ...(data.windowStart !== undefined && { windowStart: data.windowStart }),
    ...(data.windowEnd !== undefined && { windowEnd: data.windowEnd }),
    ...(data.locationRadiusM !== undefined && {
      locationRadiusM: data.locationRadiusM,
    }),
    ...(data.specificPlace !== undefined && {
      specificPlace: data.specificPlace,
    }),
    ...(data.brand !== undefined && { brand: data.brand }),
    ...(data.color !== undefined && { color: data.color }),
    ...(data.distinguishingMarks !== undefined && {
      distinguishingMarks: data.distinguishingMarks,
    }),
    ...(data.identifiers !== undefined && { identifiers: data.identifiers }),
    ...(data.itemLocation !== undefined && { itemLocation: data.itemLocation }),
    ...(data.itemLocationNote !== undefined && {
      itemLocationNote: data.itemLocationNote,
    }),
    ...(data.locationRadiusM === undefined && { locationRadiusM: 200 }),
  };
}

async function replaceQuestions(
  tx: Prisma.TransactionClient,
  reportId: string,
  questions: NonNullable<FoundDraftData["questions"]>,
) {
  await tx.verificationQuestion.deleteMany({ where: { reportId } });
  await tx.verificationQuestion.createMany({
    data: questions.map(({ position, prompt, answer }) => ({
      reportId,
      position,
      prompt,
      expectedAnswerEnc: encryptAnswer(answer),
    })),
  });
}

export async function saveFoundDraft(
  userId: string,
  reportId: string | null,
  partialData: unknown,
) {
  const data = parseFoundDraft(partialData);
  return prisma.$transaction(async (tx) => {
    if (data.categoryId) await validateReferences(tx, data);
    if (reportId === null) {
      const report = await tx.report.create({
        data: { ...foundPrismaData(data), reporterId: userId },
        select: reportSelect,
      });
      if (data.questions) await replaceQuestions(tx, report.id, data.questions);
      return report;
    }
    const report = await tx.report.findUnique({
      where: { id: reportId },
      select: { id: true, reporterId: true, type: true, status: true },
    });
    if (!report) throw new NotFound();
    if (report.reporterId !== userId) throw new Forbidden();
    if (report.type !== "FOUND" || report.status !== ReportStatus.DRAFT)
      throw new InvalidState();
    await validateReferences(tx, data);
    const updated = await tx.report.updateMany({
      where: {
        id: reportId,
        reporterId: userId,
        type: "FOUND",
        status: ReportStatus.DRAFT,
      },
      data: foundPrismaData(data) as Prisma.ReportUncheckedUpdateInput,
    });
    if (updated.count !== 1) throw new InvalidState();
    if (data.questions) await replaceQuestions(tx, reportId, data.questions);
    return tx.report.findUniqueOrThrow({
      where: { id: reportId },
      select: reportSelect,
    });
  });
}

export async function getOwnFoundDraft(userId: string, reportId: string) {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    select: {
      ...reportSelect,
      verificationQuestions: {
        orderBy: { position: "asc" },
        select: { position: true, prompt: true, expectedAnswerEnc: true },
      },
    },
  });
  if (!report || report.type !== "FOUND") throw new NotFound();
  if (report.reporterId !== userId) throw new Forbidden();
  if (report.status !== ReportStatus.DRAFT) throw new InvalidState();
  return {
    ...report,
    questions: report.verificationQuestions.map((question) => ({
      position: question.position,
      prompt: question.prompt,
      answer: decryptAnswer(question.expectedAnswerEnc),
    })),
  };
}

export async function submitFoundReport(userId: string, reportId: string) {
  return prisma.$transaction(async (tx) => {
    const report = await tx.report.findUnique({
      where: { id: reportId },
      select: {
        ...reportSelect,
        verificationQuestions: {
          orderBy: { position: "asc" },
          select: { position: true, prompt: true, expectedAnswerEnc: true },
        },
      },
    });
    if (!report || report.type !== "FOUND") throw new NotFound();
    if (report.reporterId !== userId) throw new Forbidden();
    if (report.status !== ReportStatus.DRAFT) throw new InvalidState();
    const questions = report.verificationQuestions.map((question) => ({
      ...question,
      answer: decryptAnswer(question.expectedAnswerEnc),
    }));
    const parsed = readyFoundReportSchema.safeParse({ ...report, questions });
    if (!parsed.success) throw new ValidationFailed(parsed.error.issues);
    await validateReferences(tx, parsed.data);
    const submittedAt = new Date();
    await enforceSubmissionLimit(tx, userId, "FOUND", submittedAt);
    const updated = await tx.report.updateMany({
      where: {
        id: reportId,
        reporterId: userId,
        type: "FOUND",
        status: "DRAFT",
      },
      data: { status: "OPEN", submittedAt },
    });
    if (updated.count !== 1) throw new InvalidState();
    return tx.report.findUniqueOrThrow({
      where: { id: reportId },
      select: reportSelect,
    });
  });
}

export async function saveDraft(
  type: "LOST" | "FOUND",
  userId: string,
  reportId: string | null,
  data: unknown,
) {
  return type === "LOST"
    ? saveLostDraft(userId, reportId, data)
    : saveFoundDraft(userId, reportId, data);
}
