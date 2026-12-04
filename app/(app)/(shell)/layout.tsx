import { type ReactNode } from "react";
import { Suspense } from "react";
import { currentUser } from "@clerk/nextjs/server";
import { connection } from "next/server";

import { AppNav } from "@/components/app/app-nav";
import { getCurrentAppUser } from "@/server/services/current-user";
import { getUnreadMatchCount } from "@/server/services/dashboard";

export default function AppShellLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AppShellContent>{children}</AppShellContent>
    </Suspense>
  );
}

async function AppShellContent({ children }: { children: ReactNode }) {
  await connection();
  const [user, appUser] = await Promise.all([
    currentUser(),
    getCurrentAppUser(),
  ]);
  const unreadMatches = await getUnreadMatchCount(appUser.id);

  return (
    <>
      <AppNav
        firstName={user?.firstName ?? null}
        email={user?.primaryEmailAddress?.emailAddress ?? null}
        unreadMatches={unreadMatches}
      />
      {children}
    </>
  );
}
