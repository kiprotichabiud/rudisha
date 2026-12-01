"use server";

import { clerkClient } from "@clerk/nextjs/server";

import {
  AFTER_ONBOARDING_PATH,
  REPORT_FOUND_PATH,
  REPORT_LOST_PATH,
} from "@/lib/auth-routes";
import { getValidAreaIds } from "@/lib/areas";
import { prisma } from "@/server/db/client";
import { getCurrentAppUser } from "@/server/services/current-user";

export type OnboardingIntent = "lost" | "found" | "dashboard" | "skip";

interface OnboardingChoices {
  areas: unknown;
  intent: OnboardingIntent;
}

function getNextPath(intent: OnboardingIntent): string {
  if (intent === "lost") return REPORT_LOST_PATH;
  if (intent === "found") return REPORT_FOUND_PATH;
  return AFTER_ONBOARDING_PATH;
}

export async function completeOnboarding({ areas, intent }: OnboardingChoices) {
  if (!["lost", "found", "dashboard", "skip"].includes(intent)) {
    throw new Error("Invalid onboarding choice.");
  }

  const validAreas = intent === "skip" ? [] : getValidAreaIds(areas);
  const user = await getCurrentAppUser();
  if (user.isSuspended) {
    throw new Error("This account is suspended.");
  }

  await prisma.$transaction(async (transaction) => {
    const selectedAreas = await transaction.area.findMany({
      where: { slug: { in: validAreas } },
      select: { id: true, slug: true },
    });

    if (selectedAreas.length !== validAreas.length) {
      throw new Error("One or more selected areas are not available.");
    }

    await transaction.userArea.deleteMany({ where: { userId: user.id } });

    if (selectedAreas.length > 0) {
      await transaction.userArea.createMany({
        data: selectedAreas.map(({ id: areaId }) => ({
          userId: user.id,
          areaId,
        })),
      });
    }
  });

  const client = await clerkClient();
  await client.users.updateUserMetadata(user.clerkUserId, {
    publicMetadata: {
      onboardingComplete: true,
      areas: validAreas,
    },
  });

  return getNextPath(intent);
}
