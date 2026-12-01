import "server-only";

import { auth } from "@clerk/nextjs/server";

import { prisma } from "@/server/db/client";

export async function getCurrentAppUser() {
  const { userId: clerkUserId } = await auth();

  if (!clerkUserId) {
    throw new Error("A signed-in user is required.");
  }

  return prisma.user.upsert({
    where: { clerkUserId },
    create: { clerkUserId },
    update: {},
    select: {
      id: true,
      clerkUserId: true,
      isSuspended: true,
    },
  });
}
