import { Suspense } from "react";
import { UserButton } from "@clerk/nextjs";
import { auth, currentUser } from "@clerk/nextjs/server";

import { LostReportFiledToast } from "@/components/reports/lost-report-filed-toast";
import { FoundReportFiledToast } from "@/components/reports/found-report-filed-toast";

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ filed?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 xl:px-20">
          Loading dashboard…
        </main>
      }
    >
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: Promise<{ filed?: string }>;
}) {
  await auth.protect();
  const [user, query] = await Promise.all([currentUser(), searchParams]);

  return (
    <main className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-16 sm:px-8 xl:px-20">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
          Rudisha
        </p>
        <h1 className="mt-3 font-display text-5xl">Dashboard</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Welcome{user?.firstName ? `, ${user.firstName}` : ""}.
        </p>
        <p className="mt-2 text-muted-foreground">
          Your cases will appear here.
        </p>
      </div>
      <UserButton />
      <LostReportFiledToast show={query.filed === "lost"} />
      <FoundReportFiledToast show={query.filed === "found"} />
      {/* Placeholder until the dashboard feature is built. */}
    </main>
  );
}
