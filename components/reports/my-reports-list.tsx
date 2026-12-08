import Link from "next/link";
import type { ReactNode } from "react";

import { AppButton } from "@/components/brand/app-button";
import { Chip } from "@/components/brand/chip";
import {
  caseDateLabel,
  caseStatus,
  savedTimeLabel,
  thumbnail,
} from "@/lib/dashboard";
import type { MyReportListItem } from "@/server/services/my-reports";

export type MyReportsTab = "all" | "lost" | "found";

interface MyReportsListProps {
  reports: MyReportListItem[];
  activeTab: MyReportsTab;
  counts: Record<MyReportsTab, number>;
}

const TABS: { key: MyReportsTab; label: string; href: string }[] = [
  { key: "all", label: "All", href: "/reports" },
  { key: "lost", label: "Lost", href: "/reports?type=lost" },
  { key: "found", label: "Found", href: "/reports?type=found" },
];

export function MyReportsList({
  reports,
  activeTab,
  counts,
}: MyReportsListProps) {
  return (
    <section aria-label="Your reports" className="flex flex-col gap-6">
      <nav aria-label="Filter reports" className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const active = tab.key === activeTab;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`rounded-full px-4 py-2 font-mono text-[11px] tracking-[0.08em] uppercase transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                active
                  ? "bg-foreground text-background"
                  : "border border-border bg-card text-foreground hover:bg-secondary"
              }`}
            >
              {tab.label} {counts[tab.key]}
            </Link>
          );
        })}
      </nav>

      {reports.length === 0 ? (
        <section className="rounded-card border border-border bg-card p-7 sm:p-9">
          <h2 className="font-display text-3xl leading-tight">
            No reports yet.
          </h2>
          <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
            Lost something or found something? Start a report and we will watch
            for matches every hour.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <AppButton asChild variant="dark" arrow>
              <Link href="/reports/new/lost">Report lost</Link>
            </AppButton>
            <AppButton asChild variant="ghost">
              <Link href="/reports/new/found">Post a found item</Link>
            </AppButton>
          </div>
        </section>
      ) : (
        <ul className="flex flex-col gap-3">
          {reports.map((report) => (
            <ReportRow key={report.id} report={report} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ReportRow({ report }: { report: MyReportListItem }) {
  const draft = report.status === "DRAFT";
  const status = caseStatus(report);
  const image = thumbnail(report.category);
  const title =
    report.title?.trim() || (draft ? "Untitled draft" : "Untitled report");
  const dateLabel = draft
    ? `SAVED ${savedTimeLabel(report.updatedAt)}`
    : [
        report.area?.name,
        report.occurredOn ? caseDateLabel(report.occurredOn) : "",
      ]
        .filter(Boolean)
        .join(" · ");

  let action: ReactNode = null;
  if (status.buttonLabel && status.href) {
    const label = draft ? "Continue" : "Open";
    const href = draft ? `/reports/${report.id}/edit` : `/reports/${report.id}`;
    action = (
      <AppButton
        asChild
        size="compact"
        variant="ghost"
        className="h-[38px] px-4 text-xs"
      >
        <Link href={href} aria-label={`${label}: ${title}`}>
          {label}
        </Link>
      </AppButton>
    );
  }

  return (
    <li className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-card border border-border bg-card p-4 sm:grid-cols-[92px_minmax(0,1fr)_auto] sm:p-5">
      <div
        aria-hidden="true"
        className={`grid h-16 w-16 place-items-center rounded-input font-display text-2xl sm:h-[92px] sm:w-[92px] sm:text-3xl ${image.background}`}
      >
        {image.initials}
      </div>
      <div className="min-w-0">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Chip variant="neutral">{report.type}</Chip>
        </div>
        <h2 className="truncate font-display text-xl leading-tight sm:text-2xl">
          {title}
        </h2>
        {dateLabel ? (
          <p className="mt-1 truncate font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
            {dateLabel}
          </p>
        ) : null}
      </div>
      <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:flex-col sm:items-end">
        {status.hidden ? (
          <Chip variant="neutral">{report.status}</Chip>
        ) : (
          <Chip variant={status.variant}>{status.chip}</Chip>
        )}
        {action}
      </div>
    </li>
  );
}
