import Link from "next/link";
import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { connection } from "next/server";

import { AppButton } from "@/components/brand/app-button";
import { Chip } from "@/components/brand/chip";
import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { MatchScoreRing } from "@/components/brand/match-score-ring";
import { thumbnail, caseDateLabel } from "@/lib/dashboard";
import { bandLabel, expiryLabel } from "@/lib/matches";
import { getCurrentAppUser } from "@/server/services/current-user";
import { listMatchesForOwner } from "@/server/services/matches";

const statusVariants = {
  SUGGESTED: "highlight",
  DISMISSED: "neutral",
  VERIFYING: "dark",
  VERIFIED: "success",
  REJECTED: "neutral",
  CLOSED: "success",
  EXPIRED: "neutral",
} as const;

export default function MatchesPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-16 sm:px-8">
          <LoadingSpinner label="Loading matches" />
          <span aria-hidden="true">Loading matches…</span>
        </main>
      }
    >
      <MatchesContent />
    </Suspense>
  );
}

async function MatchesContent() {
  await connection();
  await auth.protect();
  const user = await getCurrentAppUser();
  const matches = await listMatchesForOwner(user.id);
  const now = new Date();

  return (
    <main className="mx-auto w-full max-w-[1600px] px-5 pb-12 pt-10 sm:px-8 min-[1440px]:px-20 min-[1440px]:py-14">
      <header className="mb-8">
        <h1 className="font-display text-[42px] leading-none tracking-[-0.03em] sm:text-[52px]">
          Your matches
        </h1>
      </header>

      {matches.length === 0 ? (
        <section className="rounded-card border border-border bg-card p-7 sm:p-9">
          <p className="max-w-xl text-base leading-7 text-muted-foreground">
            No matches yet. We check every hour and will tell you here.
          </p>
        </section>
      ) : (
        <div className="flex flex-col gap-3">
          {matches.map((match) => {
            const image = thumbnail(match.lostReport.category);
            const band = bandLabel(match.score);
            const foundDate = match.foundReport.occurredOn
              ? caseDateLabel(match.foundReport.occurredOn)
              : null;
            const foundArea = match.foundReport.area?.name;

            return (
              <article
                key={match.id}
                className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-x-4 gap-y-4 rounded-card border border-border bg-card p-4 sm:grid-cols-[72px_minmax(0,1fr)_auto] sm:gap-x-5 sm:p-5"
              >
                <div
                  aria-hidden="true"
                  className={`grid h-14 w-14 place-items-center rounded-input font-display text-xl sm:h-[72px] sm:w-[72px] sm:text-2xl ${image.background}`}
                >
                  {image.initials}
                </div>
                <div className="min-w-0">
                  <p className="mb-1 font-mono text-[9px] tracking-[0.08em] text-muted-foreground uppercase">
                    Match #{match.reference}
                  </p>
                  <h2 className="truncate font-display text-xl leading-tight sm:text-2xl">
                    {match.lostReport.title ?? "Untitled report"}
                  </h2>
                  <p className="mt-1 truncate font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
                    {foundDate ? `Found ${foundDate}` : "Found"}
                    {foundArea ? ` · ${foundArea}` : ""}
                  </p>
                </div>
                <div className="col-span-2 flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-border pt-3 sm:col-span-1 sm:justify-end sm:border-0 sm:pt-0">
                  <div className="flex min-w-0 flex-wrap items-center gap-3">
                    <MatchScoreRing
                      score={match.score}
                      size={56}
                      darkSurface
                      ariaLabel={`Match score ${match.score} percent${band ? `, ${band.toLowerCase()}` : ""}`}
                    />
                    {band && (
                      <span className="font-mono text-[10px] text-muted-foreground uppercase">
                        {band}
                      </span>
                    )}
                    <Chip variant={statusVariants[match.status]}>
                      {match.status}
                    </Chip>
                    {match.status === "SUGGESTED" && (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {expiryLabel(now, match.expiresAt)}
                      </span>
                    )}
                  </div>
                  <AppButton
                    asChild
                    size="compact"
                    arrow
                    className="h-[38px] px-4 text-xs"
                  >
                    <Link href={`/matches/${match.id}`}>Review</Link>
                  </AppButton>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
