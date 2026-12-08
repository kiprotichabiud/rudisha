import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";

import { AppNav } from "@/components/app/app-nav";
import { MarkSeen } from "@/components/matches/mark-seen";
import { MatchScreen } from "@/components/matches/match-screen";
import { getCurrentAppUser } from "@/server/services/current-user";
import { getUnreadMatchCount } from "@/server/services/dashboard";
import { getMatchForOwner, NotFound } from "@/server/services/matches";

export default function MatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-background" />}>
      <MatchContent params={params} />
    </Suspense>
  );
}

async function MatchContent({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<ReactNode> {
  await connection();
  const { userId } = await auth();
  if (!userId) notFound();

  const [{ id }, clerkUser, appUser] = await Promise.all([
    params,
    currentUser(),
    getCurrentAppUser(),
  ]);
  if (appUser.isSuspended) notFound();

  let match;
  try {
    match = await getMatchForOwner(appUser.id, id);
  } catch (error) {
    if (error instanceof NotFound) notFound();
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
      <MarkSeen matchId={match.id} />
      <MatchScreen match={match} now={new Date()} />
    </>
  );
}
