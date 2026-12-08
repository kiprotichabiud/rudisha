import { auth, currentUser } from "@clerk/nextjs/server";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AppNav } from "@/components/app/app-nav";
import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { FinderReviewScreen } from "@/components/verification/finder-review-screen";
import { getCurrentAppUser } from "@/server/services/current-user";
import { getUnreadMatchCount } from "@/server/services/dashboard";
import {
  getReviewForFinder,
  NotFound as ReviewNotFound,
} from "@/server/services/verification";

export default function FinderReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[60vh] items-center justify-center">
          <LoadingSpinner label="Loading review" />
        </main>
      }
    >
      <FinderReviewContent params={params} />
    </Suspense>
  );
}

async function FinderReviewContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { userId } = await auth();
  if (!userId) notFound();

  const [{ id }, clerkUser, user] = await Promise.all([
    params,
    currentUser(),
    getCurrentAppUser(),
  ]);
  if (user.isSuspended) notFound();

  let review;
  try {
    review = await getReviewForFinder(user.id, id);
  } catch (error) {
    if (error instanceof ReviewNotFound) notFound();
    throw error;
  }
  if (review.screenState === "notFound") notFound();

  const unreadMatches = await getUnreadMatchCount(user.id);

  return (
    <>
      <AppNav
        firstName={clerkUser?.firstName ?? null}
        email={clerkUser?.primaryEmailAddress?.emailAddress ?? null}
        unreadMatches={unreadMatches}
      />
      <FinderReviewScreen review={review} />
    </>
  );
}
