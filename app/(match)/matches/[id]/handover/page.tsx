import { auth, currentUser } from "@clerk/nextjs/server";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AppNav } from "@/components/app/app-nav";
import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { FinderHandoverScreen } from "@/components/handover/finder-handover-screen";
import { OwnerHandoverScreen } from "@/components/handover/owner-handover-screen";
import { getCurrentAppUser } from "@/server/services/current-user";
import { getUnreadMatchCount } from "@/server/services/dashboard";
import {
  getHandoverForParty,
  NotFound as HandoverNotFound,
} from "@/server/services/handover";

export default function HandoverPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[60vh] items-center justify-center">
          <LoadingSpinner label="Loading handover" />
        </main>
      }
    >
      <HandoverContent params={params} />
    </Suspense>
  );
}

async function HandoverContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { userId } = await auth();
  if (!userId) notFound();

  const [{ id }, clerkUser, appUser] = await Promise.all([
    params,
    currentUser(),
    getCurrentAppUser(),
  ]);
  if (appUser.isSuspended) notFound();

  let handover;
  try {
    handover = await getHandoverForParty(appUser.id, id);
  } catch (error) {
    if (error instanceof HandoverNotFound) notFound();
    throw error;
  }

  const unreadMatches = await getUnreadMatchCount(appUser.id);

  return (
    <>
      <AppNav
        firstName={clerkUser?.firstName ?? null}
        email={clerkUser?.primaryEmailAddress?.emailAddress ?? null}
        unreadMatches={unreadMatches}
      />
      {handover.role === "owner" ? (
        <OwnerHandoverScreen handover={handover} />
      ) : (
        <FinderHandoverScreen handover={handover} />
      )}
    </>
  );
}
