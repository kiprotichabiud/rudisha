import Link from "next/link";

import { AppButton } from "@/components/brand/app-button";
import { MatchScoreRing } from "@/components/brand/match-score-ring";
import { caseDateLabel, savedTimeLabel } from "@/lib/dashboard";
import type { DashboardAlert } from "@/server/services/dashboard";

export function MatchAlert({
  alert,
  now,
}: {
  alert: DashboardAlert | null;
  now: Date;
}) {
  if (!alert) return null;

  if (alert.kind === "handover") {
    const owner = alert.view === "owner";

    return (
      <section className="mt-8 flex flex-col gap-6 rounded-panel bg-foreground p-6 text-background sm:flex-row sm:items-center sm:gap-7 sm:p-8">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10px] tracking-[0.1em] text-primary uppercase">
            Action needed · {savedTimeLabel(now)}
          </p>
          <h2 className="mt-2 font-display text-3xl leading-[1.05] text-background sm:text-[36px]">
            {owner
              ? "Your match is verified. Time to arrange the handover."
              : "You approved the owner. Time to hand the item back."}
          </h2>
        </div>
        <AppButton
          asChild
          size="compact"
          arrow
          className="self-start sm:self-center"
        >
          <Link href={`/matches/${alert.matchId}/handover`}>
            {owner ? "Show code" : "Enter code"}
          </Link>
        </AppButton>
      </section>
    );
  }

  return (
    <section className="mt-8 flex flex-col gap-6 rounded-panel bg-foreground p-6 text-background sm:flex-row sm:items-center sm:gap-7 sm:p-8">
      <MatchScoreRing score={alert.score} size={92} />
      <div className="min-w-0 flex-1">
        <p className="font-mono text-[10px] tracking-[0.1em] text-primary uppercase">
          Action needed · {savedTimeLabel(now)}
        </p>
        <h2 className="mt-2 font-display text-3xl leading-[1.05] text-background sm:text-[36px]">
          A possible match for your {alert.itemTitle}
        </h2>
        <p className="mt-2 text-sm leading-6 text-background/75">
          Found {caseDateLabel(alert.foundDate)} near {alert.areaName}. Compare
          the details, then tell us if it&apos;s yours.
        </p>
      </div>
      <AppButton
        asChild
        size="compact"
        arrow
        className="self-start sm:self-center"
      >
        <Link href={`/matches/${alert.matchId}`}>Review match</Link>
      </AppButton>
    </section>
  );
}
