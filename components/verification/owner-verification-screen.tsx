"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { submitAnswersAction } from "@/app/(match)/matches/[id]/verify/actions";
import { AppButton } from "@/components/brand/app-button";
import { Chip } from "@/components/brand/chip";
import { Field } from "@/components/auth/field";
import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { Pill } from "@/components/brand/pill";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { HANDOVER_ENABLED } from "@/lib/nav";
import { attemptsLeft, attemptsBannerText } from "@/lib/verification";
import type { getVerificationForOwner } from "@/server/services/verification";

type OwnerVerification = Awaited<ReturnType<typeof getVerificationForOwner>>;

interface OwnerVerificationScreenProps {
  verification: OwnerVerification;
}

function formatFoundDate(date: Date | null): string {
  if (!date) return "DATE UNKNOWN";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    day: "2-digit",
    month: "short",
  })
    .format(date)
    .toUpperCase();
}

function formatSentTime(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function PublicFoundCard({ verification }: OwnerVerificationScreenProps) {
  const { foundReport } = verification;
  const category = foundReport.category;
  const categoryName = category?.name ?? "Item";
  const phone = category?.slug === "phone";
  const initials = categoryName.trim().slice(0, 2).toUpperCase() || "?";
  const rows = [
    "Model and colour",
    phone ? "Lock screen" : "Contents or markings",
    "Marks and damage",
  ];

  return (
    <section
      aria-label="Found report public view"
      className="rounded-panel bg-card p-6 sm:p-7"
    >
      <p className="mb-4 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
        Found report · public view
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        <Chip className="h-6 px-2 text-[9px]">Found</Chip>
        <Chip className="h-6 px-2 text-[9px]">{categoryName}</Chip>
      </div>
      <div className="mb-4 flex items-center gap-4">
        <div
          aria-hidden="true"
          className="grid h-16 w-16 shrink-0 place-items-center rounded-input bg-mint font-display text-2xl text-green"
        >
          {initials}
        </div>
        <h2 className="font-display text-[27px] leading-[1.05] tracking-[-0.02em]">
          {foundReport.title || "Found item"}
        </h2>
      </div>
      <p className="mb-5 font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
        {foundReport.area?.name ?? "AREA UNKNOWN"} ·{" "}
        {formatFoundDate(foundReport.occurredOn)}
      </p>
      <div className="space-y-2 border-t border-border pt-4">
        {rows.map((row) => (
          <div
            key={row}
            className="flex min-h-10 items-center justify-between gap-3 rounded-input bg-background px-4 py-2"
          >
            <span className="text-sm text-muted-foreground">{row}</span>
            <Chip className="h-5 px-2 text-[8px]">Locked</Chip>
          </div>
        ))}
      </div>
    </section>
  );
}

function PrivacyCard() {
  const safeguards = [
    "Answers are stored encrypted",
    "Three attempts, then the case moves on",
    "Contact details are never shared. Chat stays inside Rudisha.",
  ];

  return (
    <section className="rounded-panel bg-green p-6 text-background sm:p-7">
      <p className="mb-3 font-mono text-[9px] tracking-[0.14em] text-mint uppercase">
        Private by design
      </p>
      <h2 className="mb-4 font-display text-[22px] leading-[1.05]">
        Only the finder sees your answers.
      </h2>
      <ul className="space-y-2">
        {safeguards.map((item) => (
          <li
            key={item}
            className="flex gap-2 text-sm leading-5 text-background/90"
          >
            <span aria-hidden="true" className="font-semibold text-mint">
              ✓
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function VerificationForm({ verification }: OwnerVerificationScreenProps) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);
  const left = attemptsLeft(verification.attemptsUsed);
  const latest = verification.latestAttempt;

  function validateAnswers(): boolean {
    const next: Record<string, string> = {};
    for (const question of verification.questions) {
      const value = (answers[question.id] ?? "").trim();
      if (value.length === 0) {
        next[question.id] = "Answer this question before you send.";
      } else if (value.length > 200) {
        next[question.id] = "Keep your answer to 200 characters or fewer.";
      }
    }
    setFieldErrors(next);

    const firstInvalid = verification.questions.find((q) => next[q.id]);
    if (firstInvalid) {
      document
        .getElementById(`verification-answer-${firstInvalid.id}`)
        ?.focus();
    }
    return Object.keys(next).length === 0;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;
    setNotice(null);
    if (validateAnswers()) setDialogOpen(true);
  }

  async function sendAnswers() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setNotice(null);

    const payload = verification.questions.map((question) => ({
      questionId: question.id,
      answer: (answers[question.id] ?? "").trim(),
    }));

    let result;
    try {
      result = await submitAnswersAction({
        matchId: verification.id,
        answers: payload,
      });
    } catch {
      result = {
        ok: false as const,
        message: "We couldn't send your answers. Please try again.",
      };
    }

    pendingRef.current = false;
    setPending(false);
    setDialogOpen(false);

    if (!result.ok) {
      setNotice(result.message);
      return;
    }

    setAnswers({});
    setFieldErrors({});
    toast.success("Answers sent. The finder will review them.");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {latest?.status === "REJECTED" ? (
        <div
          role="status"
          className="rounded-card bg-rose px-6 py-4 text-sm leading-6 text-destructive"
        >
          <p className="font-semibold">
            That wasn&apos;t a match. You have {left}{" "}
            {left === 1 ? "attempt" : "attempts"} left.
          </p>
          {latest.reviewNote ? (
            <p className="mt-1">{latest.reviewNote}</p>
          ) : null}
        </div>
      ) : null}

      {verification.questions.map((question, index) => (
        <section
          key={question.id}
          className="rounded-card border border-border bg-card p-5 sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
              Question {index + 1}
            </p>
            <Chip className="h-5 px-2 text-[8px]">Required</Chip>
          </div>
          <h2 className="mb-4 font-sans text-lg font-semibold leading-6">
            {question.prompt}
          </h2>
          <Field
            id={`verification-answer-${question.id}`}
            label={`Your answer to question ${index + 1}`}
            labelClassName="sr-only"
            value={answers[question.id] ?? ""}
            onChange={(event) =>
              setAnswers((current) => ({
                ...current,
                [question.id]: event.target.value,
              }))
            }
            placeholder="Type your answer"
            maxLength={200}
            autoComplete="off"
            required
            aria-required="true"
            error={fieldErrors[question.id]}
            disabled={pending}
            className="bg-background text-[17px]"
          />
        </section>
      ))}

      <p className="px-1 text-sm leading-5 text-muted-foreground">
        Never type a password, PIN or ID number. A real finder will never ask
        for one.
      </p>
      <div className="rounded-input bg-accent px-5 py-3 font-mono text-[10px] tracking-[0.08em] text-rust uppercase">
        {attemptsBannerText(verification.attemptsUsed)}
      </div>
      {notice ? (
        <p
          role="alert"
          className="rounded-card bg-rose px-4 py-3 text-sm text-destructive"
        >
          {notice}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <AppButton asChild variant="ghost">
          <Link href={`/matches/${verification.id}`}>Back</Link>
        </AppButton>
        <AppButton type="submit" variant="dark" arrow disabled={pending}>
          Submit answers
        </AppButton>
      </div>

      <AlertDialog
        open={dialogOpen}
        onOpenChange={(open) => !pending && setDialogOpen(open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send your answers?</AlertDialogTitle>
            <AlertDialogDescription>
              You have {left} {left === 1 ? "attempt" : "attempts"} left. Check
              your answers first.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>
              Keep editing
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(event) => {
                event.preventDefault();
                void sendAnswers();
              }}
            >
              {pending ? (
                <>
                  <LoadingSpinner decorative className="mr-2" />
                  Please wait…
                </>
              ) : (
                "Send answers"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}

function StatusCard({ verification }: OwnerVerificationScreenProps) {
  const state = verification.screenState;
  const attempt = verification.latestAttempt;

  if (state === "waiting" && attempt) {
    return (
      <section className="rounded-panel bg-card p-7 sm:p-9" role="status">
        <Pill className="mb-5">Attempt {attempt.attemptNo} · Pending</Pill>
        <h2 className="font-display text-4xl leading-tight">Answers sent.</h2>
        <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">
          The finder will review them. We will tell you here when they do.
        </p>
        <p className="mt-4 font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
          Sent {formatSentTime(attempt.submittedAt)}
        </p>
        <AppButton asChild variant="ghost" className="mt-7">
          <Link href={`/matches/${verification.id}`}>Back to match</Link>
        </AppButton>
      </section>
    );
  }

  if (state === "approved") {
    return (
      <section className="rounded-panel bg-card p-7 sm:p-9" role="status">
        <Chip variant="success">Approved</Chip>
        <h2 className="mt-5 font-display text-4xl leading-tight">
          You proved it&apos;s yours.
        </h2>
        <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">
          Next: arrange the handover.
        </p>
        {HANDOVER_ENABLED ? (
          <AppButton asChild arrow className="mt-7">
            <Link href={`/matches/${verification.id}/handover`}>
              Go to handover
            </Link>
          </AppButton>
        ) : (
          <>
            <AppButton
              type="button"
              disabled
              title="Coming soon"
              className="mt-7 cursor-not-allowed opacity-60"
              arrow
            >
              Go to handover
            </AppButton>
            <span className="sr-only">Coming soon</span>
          </>
        )}
      </section>
    );
  }

  if (state === "exhausted") {
    return (
      <section className="rounded-panel bg-card p-7 sm:p-9" role="status">
        <h2 className="font-display text-4xl leading-tight">
          This one didn&apos;t work out.
        </h2>
        <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">
          You&apos;ve used all three attempts. Your report stays open and we
          will keep watching for other matches.
        </p>
        <AppButton asChild variant="ghost" className="mt-7">
          <Link href="/dashboard">Back to dashboard</Link>
        </AppButton>
      </section>
    );
  }

  return null;
}

export function OwnerVerificationScreen({
  verification,
}: OwnerVerificationScreenProps) {
  const state = verification.screenState;
  const hasForm = state === "form";

  return (
    <main className="mx-auto w-full max-w-[1440px] px-5 pb-12 pt-8 sm:px-8 min-[1440px]:px-20 min-[1440px]:pb-16 min-[1440px]:pt-10">
      <div className="grid grid-cols-1 items-start gap-8 min-[1100px]:grid-cols-[minmax(0,744px)_minmax(360px,456px)] min-[1100px]:justify-between min-[1100px]:gap-10 min-[1200px]:gap-16 min-[1440px]:gap-20">
        <div className="min-w-0">
          <header className="mb-7">
            <Pill className="mb-5">Step 04 · Ownership</Pill>
            <h1 className="max-w-[650px] font-display text-[52px] leading-[0.94] tracking-[-0.03em] sm:text-[64px] min-[1100px]:text-[76px]">
              Prove it&apos;s
              <br />
              <span className="text-rust">yours.</span>
            </h1>
            <p className="mt-4 max-w-[600px] text-lg leading-7 text-muted-foreground">
              Answer the finder&apos;s private questions. Only the real owner
              will know them.
            </p>
          </header>

          {hasForm ? (
            <VerificationForm verification={verification} />
          ) : (
            <StatusCard verification={verification} />
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-5 min-[1100px]:pt-[106px]">
          <PublicFoundCard verification={verification} />
          <PrivacyCard />
        </aside>
      </div>
    </main>
  );
}
