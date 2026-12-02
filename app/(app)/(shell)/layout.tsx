import { type ReactNode } from "react";
import { currentUser } from "@clerk/nextjs/server";

import { AppNav } from "@/components/app/app-nav";

export default async function AppShellLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await currentUser();

  return (
    <>
      <AppNav
        firstName={user?.firstName ?? null}
        email={user?.primaryEmailAddress?.emailAddress ?? null}
      />
      {children}
    </>
  );
}
