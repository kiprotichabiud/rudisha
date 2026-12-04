import { Suspense } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { connection } from "next/server";

import { ActivityCard } from "@/components/dashboard/activity-card";
import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { DismissedMatchToast } from "@/components/dashboard/dismissed-match-toast";
import { DashboardCases } from "@/components/dashboard/dashboard-cases";
import { DashboardGreetingRow } from "@/components/dashboard/dashboard-greeting-row";
import { MatchAlert } from "@/components/dashboard/match-alert";
import { LostReportFiledToast } from "@/components/reports/lost-report-filed-toast";
import { FoundReportFiledToast } from "@/components/reports/found-report-filed-toast";
import { getDashboardRenderTime } from "@/lib/dashboard/render-time";
import { getCurrentAppUser } from "@/server/services/current-user";
import { getDashboardData } from "@/server/services/dashboard";

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ filed?: string; tab?: string; dismissed?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-16 sm:px-8 xl:px-20">
          <LoadingSpinner label="Loading dashboard" />
          <span aria-hidden="true">Loading dashboard…</span>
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
  searchParams: Promise<{ filed?: string; tab?: string; dismissed?: string }>;
}) {
  await connection();
  await auth.protect();
  const [user, query, appUser] = await Promise.all([
    currentUser(),
    searchParams,
    getCurrentAppUser(),
  ]);
  const dashboard = await getDashboardData(appUser.id);
  const activeTab =
    query.tab === "lost" || query.tab === "found" ? query.tab : "all";
  const initialNow = getDashboardRenderTime();

  return (
    <main className="mx-auto w-full max-w-[1600px] px-5 py-10 sm:px-8 min-[1440px]:px-20 min-[1440px]:py-14">
      <DashboardGreetingRow
        firstName={user?.firstName ?? null}
        initialNow={initialNow}
      />
      <LostReportFiledToast show={query.filed === "lost"} />
      <FoundReportFiledToast show={query.filed === "found"} />
      <DismissedMatchToast show={query.dismissed === "1"} />
      <MatchAlert alert={dashboard.alert} now={new Date(initialNow)} />
      <div
        className={`grid grid-cols-1 gap-6 ${dashboard.alert ? "mt-8" : "mt-10"} min-[1024px]:grid-cols-[minmax(0,1fr)_380px]`}
      >
        <DashboardCases
          cases={dashboard.cases}
          counts={dashboard.tabCounts}
          activeTab={activeTab}
        />
        <ActivityCard items={dashboard.activity} />
      </div>
    </main>
  );
}
