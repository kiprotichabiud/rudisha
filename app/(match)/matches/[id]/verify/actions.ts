"use server";

import { auth } from "@clerk/nextjs/server";
import { z } from "zod";

import { getCurrentAppUser } from "@/server/services/current-user";
import {
  InvalidState,
  NotFound,
  submitAnswers,
  ValidationFailed,
} from "@/server/services/verification";

// The service validates the answers strictly. The action only checks the
// envelope so that answer text is never inspected or logged here.
const submitInputSchema = z.object({
  matchId: z.string().uuid(),
  answers: z.array(z.unknown()),
});

export async function submitAnswersAction(input: unknown) {
  const parsed = submitInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      message: "Check your answers and try again.",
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
    await submitAnswers(user.id, parsed.data.matchId, parsed.data.answers);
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
      return {
        ok: false as const,
        message: "Check your answers and try again.",
      };
    }
    return {
      ok: false as const,
      message: "We couldn't send your answers. Please try again.",
    };
  }
}
