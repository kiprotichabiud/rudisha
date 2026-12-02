import Link from "next/link";

import { AppButton } from "@/components/brand/app-button";
import { Chip } from "@/components/brand/chip";
import { StageProgress } from "@/components/brand/stage-progress";
import {
  caseDateLabel,
  caseStatus,
  savedTimeLabel,
  thumbnail,
  type DashboardMatchContext,
} from "@/lib/dashboard";
import type { DashboardCase } from "@/server/services/dashboard";

export function CaseCard({
  item,
  match,
}: {
  item: DashboardCase;
  match?: DashboardMatchContext;
}) {
  const draft = item.status === "DRAFT";
  const status = caseStatus(item, match);
  const image = thumbnail(item.category);
  const title = item.title ?? "";
  const dateLabel = draft
    ? `SAVED ${savedTimeLabel(item.updatedAt ?? item.createdAt)}`
    : [item.area.name, item.occurredOn ? caseDateLabel(item.occurredOn) : ""]
        .filter(Boolean)
        .join(" · ")
        .toUpperCase();

  return (
    <article className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-4 rounded-card border border-border bg-card p-4 sm:grid-cols-[92px_minmax(0,1fr)] sm:gap-[22px] sm:p-[22px] md:grid-cols-[92px_minmax(0,1fr)_190px]">
      <div
        aria-hidden="true"
        className={`grid h-16 w-16 place-items-center rounded-input font-display text-[26px] sm:h-[92px] sm:w-[92px] sm:text-[34px] ${image.background}`}
      >
        {image.initials}
      </div>

      <div className="min-w-0 self-center">
        <div className="mb-1.5 flex items-center gap-2">
          <Chip className="h-5 px-2 text-[9px]">
            {draft ? "DRAFT" : item.type}
          </Chip>
        </div>
        <h3 className="truncate font-display text-xl leading-tight sm:text-2xl">
          {title}
        </h3>
        <p className="mt-1 truncate font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
          {dateLabel}
        </p>
        {status.stage !== null && status.stageName && (
          <StageProgress
            className="mt-2"
            stage={status.stage}
            stageName={status.stageName}
          />
        )}
      </div>

      <div className="col-span-2 flex flex-col items-start gap-2 pl-0 md:col-span-1 md:items-end md:pl-2">
        <Chip variant={status.variant}>{status.chip}</Chip>
        {status.buttonLabel &&
          (status.href ? (
            <AppButton
              asChild
              size="compact"
              variant={
                draft || item.status === "OPEN" || item.status === "CLOSED"
                  ? "ghost"
                  : "dark"
              }
              aria-label={`${status.buttonLabel.replace(/\s*→$/, "")}: ${title}`}
              className="h-[38px] px-4 text-xs"
            >
              <Link href={status.href}>{status.buttonLabel}</Link>
            </AppButton>
          ) : (
            <AppButton
              size="compact"
              variant="dark"
              disabled
              aria-label={`${status.buttonLabel.replace(/\s*→$/, "")}: ${title}`}
              className="h-[38px] px-4 text-xs"
            >
              {status.buttonLabel}
            </AppButton>
          ))}
      </div>
    </article>
  );
}
