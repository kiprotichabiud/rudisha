import { auth, currentUser } from "@clerk/nextjs/server";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { AppNav } from "@/components/app/app-nav";
import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { OwnerVerificationScreen } from "@/components/verification/owner-verification-screen";
import { getCurrentAppUser } from "@/server/services/current-user";
import { getUnreadMatchCount } from "@/server/services/dashboard";
import {
  getVerificationForOwner,
  NotFound as VerificationNotFound,
} from "@/server/services/verification";

export default function VerifyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[60vh] items-center justify-center">
          <LoadingSpinner label="Loading verification" />
        </main>
      }
    >
      <VerifyContent params={params} />
    </Suspense>
  );
}

async function VerifyContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { userId } = await auth();
  if (!userId) notFound();

  const [{ id }, clerkUser, user] = await Promise.all([
    params,
    currentUser(),
    getCurrentAppUser(),
  ]);
  if (user.isSuspended) notFound();

  let verification;
  try {
    verification = await getVerificationForOwner(user.id, id);
  } catch (error) {
    if (error instanceof VerificationNotFound) notFound();
    throw error;
  }

  if (verification.screenState === "redirectToMatch") {
    redirect(`/matches/${id}`);
  }
  if (verification.screenState === "notFound") notFound();

  const unreadMatches = await getUnreadMatchCount(user.id);

  return (
    <>
      <AppNav
        firstName={clerkUser?.firstName ?? null}
        email={clerkUser?.primaryEmailAddress?.emailAddress ?? null}
        unreadMatches={unreadMatches}
      />
      <OwnerVerificationScreen verification={verification} />
    </>
  );
}
