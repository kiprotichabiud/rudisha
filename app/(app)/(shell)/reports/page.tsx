import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { connection } from "next/server";

import { LoadingSpinner } from "@/components/brand/loading-spinner";
import {
  MyReportsList,
  type MyReportsTab,
} from "@/components/reports/my-reports-list";
import { getCurrentAppUser } from "@/server/services/current-user";
import { listMyReports } from "@/server/services/my-reports";

export default function MyReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-16 sm:px-8">
          <LoadingSpinner label="Loading reports" />
          <span aria-hidden="true">Loading reports…</span>
        </main>
      }
    >
      <MyReportsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MyReportsContent({
  searchParams,
}: {
  searchParams: Promise<{ type?: string | string[] }>;
}) {
  await connection();
  await auth.protect();
  const [user, query] = await Promise.all([getCurrentAppUser(), searchParams]);

  // One owner-scoped query; tab counts come from the full set.
  const all = await listMyReports(user.id);
  const activeTab: MyReportsTab =
    query.type === "lost" ? "lost" : query.type === "found" ? "found" : "all";
  const reports =
    activeTab === "all"
      ? all
      : all.filter((report) => report.type === activeTab.toUpperCase());

  const counts = {
    all: all.length,
    lost: all.filter((report) => report.type === "LOST").length,
    found: all.filter((report) => report.type === "FOUND").length,
  };

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-12 pt-10 sm:px-8 min-[1440px]:px-20 min-[1440px]:py-14">
      <header className="mb-8">
        <p className="mb-3 font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
          Your reports
        </p>
        <h1 className="font-display text-[42px] leading-none tracking-[-0.03em] sm:text-[52px]">
          My reports
        </h1>
      </header>
      <MyReportsList reports={reports} activeTab={activeTab} counts={counts} />
    </main>
  );
}
