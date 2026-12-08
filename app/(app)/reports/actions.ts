"use server";

import { auth } from "@clerk/nextjs/server";
import { z } from "zod";

import { lostDraftSchema } from "@/lib/validation/report-lost";
import { foundDraftSchema } from "@/lib/validation/report-found";
import { getCurrentAppUser } from "@/server/services/current-user";
import {
  Forbidden,
  getOwnDraft,
  InvalidState,
  NotFound,
  ReportSubmissionLimitReached,
  saveFoundDraft,
  saveLostDraft,
  submitFoundReport,
  submitLostReport,
  ValidationFailed,
} from "@/server/services/reports";

type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code:
        | "unauthenticated"
        | "not_found"
        | "forbidden"
        | "invalid_state"
        | "validation"
        | "rate_limit"
        | "error";
      message: string;
      issues?: z.ZodIssue[];
    };

const saveInputSchema = z.object({
  reportId: z.string().uuid().nullable(),
  data: lostDraftSchema,
});
const saveFoundInputSchema = z.object({
  reportId: z.string().uuid().nullable(),
  data: foundDraftSchema,
});
const reportIdSchema = z.string().uuid();

function toActionError<T>(error: unknown): ActionResult<T> {
  if (error instanceof NotFound || error instanceof Forbidden) {
    return { ok: false, code: "not_found", message: "Report not found." };
  }
  if (error instanceof InvalidState) {
    return { ok: false, code: "invalid_state", message: error.message };
  }
  if (error instanceof ReportSubmissionLimitReached) {
    return { ok: false, code: "rate_limit", message: error.message };
  }
  if (error instanceof ValidationFailed) {
    return {
      ok: false,
      code: "validation",
      message: error.message,
      issues: error.issues,
    };
  }
  // Log only the error class and Prisma code: never report content or messages.
  const detail = error as { name?: unknown; code?: unknown };
  console.error(
    "[reports] unexpected save error:",
    typeof detail.name === "string" ? detail.name : "unknown",
    typeof detail.code === "string" ? detail.code : "",
  );
  return {
    ok: false,
    code: "error",
    message: "We could not save your report. Try again.",
  };
}

async function requireAppUser() {
  const { userId } = await auth();
  if (!userId) return null;
  const user = await getCurrentAppUser();
  if (user.isSuspended) return null;
  return user;
}

export async function saveLostDraftAction(input: unknown) {
  const parsed = saveInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation",
      message: "Report details need attention.",
      issues: parsed.error.issues,
    } satisfies ActionResult<never>;
  }

  const user = await requireAppUser();
  if (!user) {
    return {
      ok: false,
      code: "unauthenticated",
      message: "Sign in to continue.",
    } satisfies ActionResult<never>;
  }

  try {
    return {
      ok: true,
      data: await saveLostDraft(
        user.id,
        parsed.data.reportId,
        parsed.data.data,
      ),
    } satisfies ActionResult<Awaited<ReturnType<typeof saveLostDraft>>>;
  } catch (error) {
    return toActionError<Awaited<ReturnType<typeof saveLostDraft>>>(error);
  }
}

export async function saveFoundDraftAction(input: unknown) {
  const parsed = saveFoundInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation",
      message: "Report details need attention.",
      issues: parsed.error.issues,
    } satisfies ActionResult<never>;
  }

  const user = await requireAppUser();
  if (!user) {
    return {
      ok: false,
      code: "unauthenticated",
      message: "Sign in to continue.",
    } satisfies ActionResult<never>;
  }

  try {
    return {
      ok: true,
      data: await saveFoundDraft(
        user.id,
        parsed.data.reportId,
        parsed.data.data,
      ),
    } satisfies ActionResult<Awaited<ReturnType<typeof saveFoundDraft>>>;
  } catch (error) {
    return toActionError<Awaited<ReturnType<typeof saveFoundDraft>>>(error);
  }
}

export async function getOwnLostDraftAction(input: unknown) {
  const parsed = reportIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "not_found",
      message: "Report not found.",
    } satisfies ActionResult<never>;
  }
  const user = await requireAppUser();
  if (!user) {
    return {
      ok: false,
      code: "unauthenticated",
      message: "Sign in to continue.",
    } satisfies ActionResult<never>;
  }
  try {
    return {
      ok: true,
      data: await getOwnDraft(user.id, parsed.data),
    } satisfies ActionResult<Awaited<ReturnType<typeof getOwnDraft>>>;
  } catch (error) {
    return toActionError<Awaited<ReturnType<typeof getOwnDraft>>>(error);
  }
}

export async function submitLostReportAction(input: unknown) {
  const parsed = reportIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "not_found",
      message: "Report not found.",
    } satisfies ActionResult<never>;
  }
  const user = await requireAppUser();
  if (!user) {
    return {
      ok: false,
      code: "unauthenticated",
      message: "Sign in to continue.",
    } satisfies ActionResult<never>;
  }
  try {
    return {
      ok: true,
      data: await submitLostReport(user.id, parsed.data),
    } satisfies ActionResult<Awaited<ReturnType<typeof submitLostReport>>>;
  } catch (error) {
    return toActionError<Awaited<ReturnType<typeof submitLostReport>>>(error);
  }
}

export async function submitFoundReportAction(input: unknown) {
  const parsed = reportIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "not_found",
      message: "Report not found.",
    } satisfies ActionResult<never>;
  }
  const user = await requireAppUser();
  if (!user) {
    return {
      ok: false,
      code: "unauthenticated",
      message: "Sign in to continue.",
    } satisfies ActionResult<never>;
  }
  try {
    return {
      ok: true,
      data: await submitFoundReport(user.id, parsed.data),
    } satisfies ActionResult<Awaited<ReturnType<typeof submitFoundReport>>>;
  } catch (error) {
    return toActionError<Awaited<ReturnType<typeof submitFoundReport>>>(error);
  }
}
