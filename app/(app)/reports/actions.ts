"use server";

import { auth } from "@clerk/nextjs/server";
import { z } from "zod";

import { lostDraftSchema } from "@/lib/validation/report-lost";
import { getCurrentAppUser } from "@/server/services/current-user";
import {
  Forbidden,
  getOwnDraft,
  InvalidState,
  NotFound,
  saveLostDraft,
  submitLostReport,
  ValidationFailed,
} from "@/server/services/reports";
import {
  confirmReportPhoto,
  getOwnReportPhoto,
  listOwnDraftPhotos,
  removeReportPhoto,
  validateReportPhotoUpload,
} from "@/server/services/report-photos";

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
        | "error";
      message: string;
      issues?: z.ZodIssue[];
    };

const saveInputSchema = z.object({
  reportId: z.string().uuid().nullable(),
  data: lostDraftSchema,
});
const reportIdSchema = z.string().uuid();

function toActionError<T>(error: unknown): ActionResult<T> {
  if (error instanceof NotFound || error instanceof Forbidden) {
    return { ok: false, code: "not_found", message: "Report not found." };
  }
  if (error instanceof InvalidState) {
    return { ok: false, code: "invalid_state", message: error.message };
  }
  if (error instanceof ValidationFailed) {
    return {
      ok: false,
      code: "validation",
      message: error.message,
      issues: error.issues,
    };
  }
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

const photoUploadSchema = z.object({
  reportId: z.string().uuid(),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  sizeBytes: z.number().int().positive().max(5 * 1024 * 1024),
});
const photoKeySchema = z.object({ reportId: z.string().uuid(), key: z.string().min(1).max(300) });
const photoIdSchema = z.object({ reportId: z.string().uuid(), photoId: z.string().uuid() });

export async function requestPhotoUploadAction(input: unknown) {
  const parsed = photoUploadSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Please use a JPEG, PNG or WebP photo up to 5 MB." };
  const user = await requireAppUser();
  if (!user) return { ok: false as const, message: "Sign in to continue." };
  try {
    await validateReportPhotoUpload(user.id, parsed.data.reportId, parsed.data.contentType, parsed.data.sizeBytes);
    return { ok: true as const, key: `reports/${parsed.data.reportId}/${crypto.randomUUID()}.jpg` };
  } catch (error) {
    const result = toActionError(error) as Extract<ActionResult<never>, { ok: false }>;
    return { ok: false as const, message: result.message };
  }
}

export async function confirmPhotoUploadAction(input: unknown) {
  const parsed = photoKeySchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Upload failed. Try again." };
  const user = await requireAppUser();
  if (!user) return { ok: false as const, message: "Sign in to continue." };
  try {
    const photo = await confirmReportPhoto(user.id, parsed.data.reportId, parsed.data.key);
    return { ok: true as const, photo };
  } catch (error) {
    const result = toActionError(error) as Extract<ActionResult<never>, { ok: false }>;
    return { ok: false as const, message: result.message };
  }
}

export async function removePhotoAction(input: unknown) {
  const parsed = photoIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Photo not found." };
  const user = await requireAppUser();
  if (!user) return { ok: false as const, message: "Sign in to continue." };
  try {
    await removeReportPhoto(user.id, parsed.data.reportId, parsed.data.photoId);
    return { ok: true as const };
  } catch (error) {
    const result = toActionError(error) as Extract<ActionResult<never>, { ok: false }>;
    return { ok: false as const, message: result.message };
  }
}

export async function listDraftPhotosAction(input: unknown) {
  const parsed = reportIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Report not found." };
  const user = await requireAppUser();
  if (!user) return { ok: false as const, message: "Sign in to continue." };
  try {
    return { ok: true as const, photos: await listOwnDraftPhotos(user.id, parsed.data) };
  } catch (error) {
    const result = toActionError(error) as Extract<ActionResult<never>, { ok: false }>;
    return { ok: false as const, message: result.message };
  }
}

// The browser receives only an authenticated app route, never a Blob URL or key.
export async function authorizePhotoReadAction(reportId: string, photoId: string) {
  const user = await requireAppUser();
  if (!user) return null;
  try {
    return await getOwnReportPhoto(user.id, reportId, photoId);
  } catch {
    return null;
  }
}
