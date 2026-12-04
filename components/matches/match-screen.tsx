import { MatchScoreRing } from "@/components/brand/match-score-ring";
import { MatchActions } from "@/components/matches/match-actions";
import Link from "next/link";
import { AppButton } from "@/components/brand/app-button";
import { Pill } from "@/components/brand/pill";
import { Chip } from "@/components/brand/chip";
import {
  askNoun,
  bandLabel,
  expiryLabel,
  foundWhenLabel,
  matchScreenState,
  ownWhenLabel,
  partBar,
  suggestedLabel,
  verdictChip,
  type VerdictChipVariant,
} from "@/lib/matches";
import { thumbnail } from "@/lib/dashboard";
import type { getMatchForOwner } from "@/server/services/matches";
import { VERIFY_ENABLED } from "@/lib/nav";

type MatchView = NonNullable<Awaited<ReturnType<typeof getMatchForOwner>>>;

const chipClasses: Record<VerdictChipVariant, string> = {
  success: "bg-mint text-green",
  highlight: "bg-accent text-rust",
  different: "bg-rose text-destructive",
  dark: "bg-foreground text-background",
};

function Verdict({ value }: { value: Parameters<typeof verdictChip>[0] }) {
  const chip = verdictChip(value);
  return (
    <Chip className={`h-5 px-2 text-[8px] ${chipClasses[chip.variant]}`}>
      {chip.label}
    </Chip>
  );
}

function DetailRow({
  label,
  children,
  verdict,
  locked = false,
}: {
  label: string;
  children: React.ReactNode;
  verdict?: Parameters<typeof verdictChip>[0];
  locked?: boolean;
}) {
  return (
    <div className="grid grid-cols-[82px_minmax(0,1fr)] items-center gap-3 border-b border-border/70 py-3 last:border-b-0 sm:grid-cols-[112px_minmax(0,1fr)]">
      <span className="font-mono text-[9px] tracking-[0.08em] text-muted-foreground uppercase">
        {label}
      </span>
      <div className="flex min-w-0 items-center justify-between gap-3">
        <span className="min-w-0 text-sm font-medium leading-5 sm:text-base">
          {children}
        </span>
        {locked ? (
          <Verdict value="LOCKED" />
        ) : verdict ? (
          <Verdict value={verdict} />
        ) : null}
      </div>
    </div>
  );
}

function CategoryThumbnail({
  category,
  found = false,
}: {
  category: MatchView["lostReport"]["category"];
  found?: boolean;
}) {
  const icon = thumbnail(category);
  return (
    <div
      aria-hidden="true"
      className={`grid h-14 w-14 shrink-0 place-items-center rounded-input font-display text-xl sm:h-[84px] sm:w-[84px] sm:text-3xl ${found ? "bg-mint text-green" : "bg-card text-rust"}`}
    >
      {icon.initials}
    </div>
  );
}

function ReportCard({
  title,
  category,
  area,
  whenLabel,
  verdicts,
  children,
  kind,
}: {
  title: string | null;
  category: MatchView["lostReport"]["category"];
  area: MatchView["lostReport"]["area"];
  whenLabel: string;
  verdicts?: MatchView["verdicts"];
  children: React.ReactNode;
  kind: "lost" | "found";
}) {
  const isLost = kind === "lost";
  return (
    <section
      aria-label={isLost ? "Your lost report" : "Found report"}
      className={`min-w-0 rounded-panel p-5 sm:p-[30px] ${isLost ? "bg-accent" : "bg-card"}`}
    >
      <p
        className={`mb-4 font-mono text-[10px] tracking-[0.1em] uppercase ${isLost ? "text-rust" : "text-green"}`}
      >
        {isLost ? "Your lost report" : "Found report"}
      </p>
      <div className="mb-4 flex min-w-0 items-center gap-4">
        <CategoryThumbnail category={category} found={!isLost} />
        <h2 className="min-w-0 font-display text-2xl leading-[1.05] sm:text-[30px]">
          {title}
        </h2>
      </div>
      <div className="border-t border-border/70">
        <DetailRow
          label="Category"
          verdict={!isLost ? verdicts?.category : undefined}
        >
          {category?.name ?? "—"}
        </DetailRow>
        <DetailRow label="Area" verdict={!isLost ? verdicts?.area : undefined}>
          {area?.name ?? "—"}
        </DetailRow>
        <DetailRow label="When" verdict={!isLost ? verdicts?.when : undefined}>
          {whenLabel}
        </DetailRow>
        {children}
      </div>
    </section>
  );
}

function ScoreColumn({ score }: { score: number }) {
  const label = bandLabel(score);
  return (
    <section className="flex min-w-0 flex-col items-center justify-center gap-3 py-3 text-center">
      <MatchScoreRing
        score={score}
        size={112}
        darkSurface
        ariaLabel={`Match score ${score} percent${label ? `, ${label.toLowerCase()}` : ""}`}
      />
      <p className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
        Match score
      </p>
      {label && <p className="font-display text-[22px]">{label}</p>}
    </section>
  );
}

function BreakdownCard({
  label,
  score,
  max,
}: {
  label: string;
  score: number;
  max: number;
}) {
  const percentage = partBar(score, max);
  return (
    <section
      aria-label={`${label}: ${score} out of ${max}`}
      className="rounded-card bg-card p-5 sm:p-[22px]"
    >
      <p className="font-mono text-[9px] tracking-[0.1em] text-muted-foreground uppercase">
        {label}
      </p>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-display text-[44px] leading-none">{score}</span>
        <span className="font-mono text-[10px] text-muted-foreground">
          / {max}
        </span>
      </div>
      <div
        role="img"
        aria-label={`${label} score ${score} of ${max}`}
        className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </section>
  );
}

function MatchStateCard({ match, now }: { match: MatchView; now: Date }) {
  const state = matchScreenState(match, now);

  if (state === "expired") {
    return (
      <div role="status" className="rounded-card bg-card p-5 text-sm leading-6">
        This suggestion has expired. We will keep watching for new matches.
      </div>
    );
  }
  if (state === "dismissed") {
    return (
      <div role="status" className="rounded-card bg-card p-5 text-sm leading-6">
        You said this isn&apos;t yours. We won&apos;t suggest it again.
      </div>
    );
  }
  if (state === "claimed") {
    return (
      <section className="rounded-panel bg-foreground p-6 text-background sm:p-[26px]">
        <h2 className="font-display text-[28px]">
          You&apos;ve claimed this item.
        </h2>
        <p className="mt-2 text-sm leading-6 text-background/75">
          The finder has been told. Next, answer their private questions to
          prove it&apos;s yours.
        </p>
        {VERIFY_ENABLED ? (
          <AppButton asChild size="compact" arrow className="mt-5">
            <Link href={`/matches/${match.id}/verify`}>
              Answer the questions
            </Link>
          </AppButton>
        ) : (
          <button
            type="button"
            disabled
            title="Coming soon"
            className="mt-5 inline-flex h-[46px] cursor-not-allowed items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground opacity-60"
          >
            Answer the questions{" "}
            <span aria-hidden="true" className="ml-2">
              →
            </span>
            <span className="sr-only">Coming soon</span>
          </button>
        )}
      </section>
    );
  }
  if (state === "inProgress") {
    return (
      <div role="status" className="rounded-card bg-card p-5 text-sm leading-6">
        This match is in progress. More details will appear here soon.
      </div>
    );
  }

  return (
    <MatchActions
      matchId={match.id}
      heading={askNoun(match.lostReport.category?.slug ?? "")}
    />
  );
}
function statusChip(status: MatchView["status"]) {
  const variants = {
    SUGGESTED: "highlight",
    DISMISSED: "neutral",
    VERIFYING: "dark",
    VERIFIED: "success",
    REJECTED: "neutral",
    CLOSED: "success",
    EXPIRED: "neutral",
  } as const;
  return <Chip variant={variants[status]}>{status}</Chip>;
}

export function MatchScreen({ match, now }: { match: MatchView; now: Date }) {
  const foundIsPhone = match.foundReport.category?.slug === "phone";
  const label = bandLabel(match.score);

  return (
    <main className="mx-auto w-full max-w-[1600px] px-5 pb-12 pt-8 sm:px-8 min-[1440px]:px-20 min-[1440px]:pt-10">
      <header className="mb-7 flex flex-col gap-4 min-[900px]:mb-8 min-[900px]:flex-row min-[900px]:items-end min-[900px]:justify-between">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <Pill className="h-6 px-2 text-[8px]">
              Match #{match.reference}
            </Pill>
            {statusChip(match.status)}
          </div>
          <h1 className="font-display text-[46px] leading-[0.98] tracking-[-0.03em] sm:text-6xl min-[1100px]:text-[72px]">
            We think we <span className="text-rust">found it.</span>
          </h1>
        </div>
        <div className="pb-1 text-left font-mono text-[10px] leading-5 tracking-[0.05em] text-muted-foreground min-[900px]:text-right">
          <p>{suggestedLabel(match.suggestedAt)}</p>
          <p>{expiryLabel(now, match.expiresAt)}</p>
        </div>
      </header>

      <div className="grid grid-cols-1 items-stretch gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_170px_minmax(0,1fr)] min-[1100px]:gap-6">
        <ReportCard
          kind="lost"
          title={match.lostReport.title}
          category={match.lostReport.category}
          area={match.lostReport.area}
          whenLabel={
            match.lostReport.occurredOn
              ? ownWhenLabel(
                  match.lostReport.occurredOn,
                  match.lostReport.windowStart,
                  match.lostReport.windowEnd,
                )
              : "—"
          }
        >
          <DetailRow label="Description">
            {match.lostReport.description ?? ""}
          </DetailRow>
        </ReportCard>

        <ScoreColumn score={match.score} />

        <ReportCard
          kind="found"
          title={match.foundReport.title}
          category={match.foundReport.category}
          area={match.foundReport.area}
          whenLabel={
            match.foundReport.occurredOn
              ? foundWhenLabel(match.foundReport.occurredOn)
              : "—"
          }
          verdicts={match.verdicts}
        >
          <DetailRow label="Description" verdict={match.verdicts.description}>
            Hidden until verified
          </DetailRow>
          {foundIsPhone ? (
            <DetailRow label="Lock screen" locked>
              Hidden until verified
            </DetailRow>
          ) : (
            <DetailRow label="Details" locked>
              Hidden until verified
            </DetailRow>
          )}
          <DetailRow label="Marks" locked>
            Hidden until verified
          </DetailRow>
          <DetailRow label="Photos" locked>
            Hidden until verified
          </DetailRow>
        </ReportCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 min-[700px]:grid-cols-3">
        <BreakdownCard label="Location" score={match.scoreLocation} max={30} />
        <BreakdownCard
          label="Text similarity"
          score={match.scoreText}
          max={40}
        />
        <BreakdownCard
          label="Attributes"
          score={match.scoreAttributes}
          max={30}
        />
      </div>

      <div className="mt-6">
        <MatchStateCard match={match} now={now} />
      </div>
      <span className="sr-only">
        {label ? `Match likelihood: ${label}` : ""}
      </span>
    </main>
  );
}
