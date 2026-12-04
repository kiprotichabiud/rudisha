import Link from "next/link";

import { AppButton } from "@/components/brand/app-button";
import { CaseCard } from "@/components/dashboard/case-card";
import type { DashboardCase } from "@/server/services/dashboard";

type CaseTab = "all" | "lost" | "found";

const tabs: Array<{ id: CaseTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "lost", label: "Lost" },
  { id: "found", label: "Found" },
];

function tabHref(tab: CaseTab): string {
  return tab === "all" ? "/dashboard" : `/dashboard?tab=${tab}`;
}

export function DashboardCases({
  cases,
  counts,
  activeTab,
}: {
  cases: DashboardCase[];
  counts: { all: number; lost: number; found: number };
  activeTab: CaseTab;
}) {
  const filteredCases = cases.filter((item) => {
    if (activeTab === "all") return true;
    return item.type.toLowerCase() === activeTab;
  });

  return (
    <section aria-labelledby="your-cases-heading">
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2
          id="your-cases-heading"
          className="font-display text-[34px] leading-none"
        >
          Your cases
        </h2>
        <nav
          aria-label="Filter cases"
          className="inline-flex w-fit items-center gap-1 rounded-full border border-border bg-card p-1.5"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            const count = counts[tab.id];

            return (
              <Link
                key={tab.id}
                href={tabHref(tab.id)}
                aria-current={selected ? "page" : undefined}
                className={`rounded-full px-3 py-2 font-mono text-[10px] tracking-[0.04em] transition-colors focus-visible:outline-2 focus-visible:outline-ring ${selected ? "bg-foreground text-background" : "text-muted-foreground hover:bg-secondary"}`}
              >
                {tab.label} {count}
              </Link>
            );
          })}
        </nav>
      </div>

      {cases.length === 0 ? (
        <div className="rounded-card border border-border bg-card p-6 sm:p-8">
          <h3 className="font-display text-2xl">No cases yet</h3>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Lost something or found something? Start a report and we will watch
            for matches every hour.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <AppButton asChild size="compact" arrow>
              <Link href="/reports/new/lost">Report lost</Link>
            </AppButton>
            <AppButton asChild variant="ghost" size="compact">
              <Link href="/reports/new/found">Post a found item</Link>
            </AppButton>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredCases.map((item) => (
            <CaseCard
              key={item.id}
              item={item}
              match={item.match ?? undefined}
            />
          ))}
        </div>
      )}
    </section>
  );
}
