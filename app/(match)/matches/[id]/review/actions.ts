"use server";

import { auth } from "@clerk/nextjs/server";
import { z } from "zod";

import { getCurrentAppUser } from "@/server/services/current-user";
import {
  InvalidState,
  NotFound,
  reviewAttempt,
  ValidationFailed,
} from "@/server/services/verification";

// The service validates the note strictly. The action only checks the
// envelope, and never logs the note or any answer text.
const reviewInputSchema = z.object({
  attemptId: z.string().uuid(),
  decision: z.enum(["approve", "reject"]),
  note: z.string().max(200).optional(),
});

export async function reviewAttemptAction(input: unknown) {
  const parsed = reviewInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      message: "Check your decision and try again.",
    };
  }

  const { userId } = await auth();
  if (!userId) {
    return { ok: false as const, message: "Please sign in and try again." };
  }

  const user = await getCurrentAppUser();
  if (user.isSuspended) {
    return { ok: false as const, message: "Please sign in and try again." };
  }

  try {
    await reviewAttempt(
      user.id,
      parsed.data.attemptId,
      parsed.data.decision,
      parsed.data.note,
    );
    return { ok: true as const };
  } catch (error) {
    if (error instanceof NotFound) {
      return {
        ok: false as const,
        message: "This match is no longer available.",
      };
    }
    if (error instanceof InvalidState) {
      return { ok: false as const, message: error.message };
    }
    if (error instanceof ValidationFailed) {
      return { ok: false as const, message: "Check your note and try again." };
    }
    return {
      ok: false as const,
      message: "We couldn't save your decision. Please try again.",
    };
  }
}
