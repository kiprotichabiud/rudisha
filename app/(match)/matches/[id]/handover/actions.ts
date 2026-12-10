"use server";

import { auth } from "@clerk/nextjs/server";
import { z } from "zod";

import { getCurrentAppUser } from "@/server/services/current-user";
import {
  enterCode,
  InvalidState,
  NotFound,
  regenerateCode,
  ValidationFailed,
} from "@/server/services/handover";

const enterCodeInputSchema = z.object({
  matchId: z.string().uuid(),
  code: z.string().max(32),
});
const regenerateInputSchema = z.object({ matchId: z.string().uuid() });

async function signedInUser() {
  const { userId } = await auth();
  if (!userId) return null;

  const user = await getCurrentAppUser();
  return user.isSuspended ? null : user;
}

export async function enterHandoverCodeAction(input: unknown) {
  const parsed = enterCodeInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, message: "Check the code and try again." };
  }

  const user = await signedInUser();
  if (!user) {
    return { ok: false as const, message: "Please sign in and try again." };
  }

  try {
    const result = await enterCode(
      user.id,
      parsed.data.matchId,
      parsed.data.code,
    );
    return { ok: true as const, ...result };
  } catch (error) {
    if (error instanceof NotFound) {
      return {
        ok: false as const,
        message: "This handover is no longer available.",
      };
    }
    if (error instanceof InvalidState) {
      return {
        ok: false as const,
        message: "This handover can no longer be confirmed.",
      };
    }
    if (error instanceof ValidationFailed) {
      return {
        ok: false as const,
        message: "Enter the code shown by the owner.",
      };
    }
    return {
      ok: false as const,
      message: "We couldn't confirm the handover. Please try again.",
    };
  }
}

export async function regenerateHandoverCodeAction(input: unknown) {
  const parsed = regenerateInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      message: "This handover is no longer available.",
    };
  }

  const user = await signedInUser();
  if (!user) {
    return { ok: false as const, message: "Please sign in and try again." };
  }

  try {
    await regenerateCode(user.id, parsed.data.matchId);
    return { ok: true as const };
  } catch (error) {
    if (error instanceof NotFound) {
      return {
        ok: false as const,
        message: "This handover is no longer available.",
      };
    }
    if (error instanceof InvalidState) {
      return { ok: false as const, message: error.message };
    }
    if (error instanceof ValidationFailed) {
      return {
        ok: false as const,
        message: "This handover is no longer available.",
      };
    }
    return {
      ok: false as const,
      message: "We couldn't create a new code. Please try again.",
    };
  }
}
