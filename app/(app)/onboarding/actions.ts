"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";

import { AFTER_ONBOARDING_PATH } from "@/lib/auth-routes";
import { getValidAreaIds } from "@/lib/areas";

export type OnboardingIntent = "lost" | "found" | "dashboard" | "skip";

interface OnboardingChoices {
  areas: unknown;
  intent: OnboardingIntent;
}

function getNextPath(intent: OnboardingIntent): string {
  // TODO: send lost/found choices to REPORT_LOST_PATH or REPORT_FOUND_PATH once those pages exist.
  if (intent === "lost") return AFTER_ONBOARDING_PATH;
  if (intent === "found") return AFTER_ONBOARDING_PATH;
  return AFTER_ONBOARDING_PATH;
}

export async function completeOnboarding({ areas, intent }: OnboardingChoices) {
  const { userId } = await auth();
  if (!userId)
    throw new Error("A signed-in user is required to complete onboarding.");
  if (!["lost", "found", "dashboard", "skip"].includes(intent)) {
    throw new Error("Invalid onboarding choice.");
  }

  const validAreas = intent === "skip" ? [] : getValidAreaIds(areas);
  const client = await clerkClient();
  await client.users.updateUserMetadata(userId, {
    publicMetadata: {
      onboardingComplete: true,
      areas: validAreas,
    },
  });

  return getNextPath(intent);
}
