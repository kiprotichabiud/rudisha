"use server";

import { auth } from "@clerk/nextjs/server";
import { z } from "zod";

import { getCurrentAppUser } from "@/server/services/current-user";
import {
  claimMatch,
  dismissMatch,
  InvalidState,
  markMatchSeen,
  NotFound,
} from "@/server/services/matches";

const matchIdSchema = z.string().uuid();

export async function markMatchSeenAction(input: unknown) {
  const matchId = matchIdSchema.safeParse(input);
  if (!matchId.success) return { ok: false as const };

  const { userId } = await auth();
  if (!userId) return { ok: false as const };

  const user = await getCurrentAppUser();
  if (user.isSuspended) return { ok: false as const };

  try {
    await markMatchSeen(user.id, matchId.data);
    return { ok: true as const };
  } catch {
    return { ok: false as const };
  }
}

async function authorizeMatchAction(input: unknown) {
  const matchId = matchIdSchema.safeParse(input);
  if (!matchId.success) return null;

  const { userId } = await auth();
  if (!userId) return null;

  const user = await getCurrentAppUser();
  if (user.isSuspended) return null;
  return { user, matchId: matchId.data };
}

export async function claimMatchAction(input: unknown) {
  const authorized = await authorizeMatchAction(input);
  if (!authorized)
    return { ok: false as const, message: "Please sign in and try again." };

  try {
    await claimMatch(authorized.user.id, authorized.matchId);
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
    return {
      ok: false as const,
      message: "We couldn't claim this match. Please try again.",
    };
  }
}

export async function dismissMatchAction(input: unknown) {
  const authorized = await authorizeMatchAction(input);
  if (!authorized)
    return { ok: false as const, message: "Please sign in and try again." };

  try {
    await dismissMatch(authorized.user.id, authorized.matchId);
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
    return {
      ok: false as const,
      message: "We couldn't dismiss this match. Please try again.",
    };
  }
}
