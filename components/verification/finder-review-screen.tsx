"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { reviewAttemptAction } from "@/app/(match)/matches/[id]/review/actions";
import { Field } from "@/components/auth/field";
import { AppButton } from "@/components/brand/app-button";
import { Chip } from "@/components/brand/chip";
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
import type { getReviewForFinder } from "@/server/services/verification";

type FinderReview = Awaited<ReturnType<typeof getReviewForFinder>>;
type Decision = "approve" | "reject";

interface FinderReviewScreenProps {
  review: FinderReview;
}

function attemptsText(left: number): string {
  return `${left} ${left === 1 ? "attempt" : "attempts"}`;
}

function ReviewForm({ review }: FinderReviewScreenProps) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<Decision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const pendingRef = useRef(false);
  const attempt = review.latestAttempt;

  async function decide(decision: Decision) {
    if (pendingRef.current || !attempt) return;
    pendingRef.current = true;
    setPending(decision);
    setError(null);

    const trimmedNote = note.trim();
    const result = await reviewAttemptAction({
      attemptId: attempt.id,
      decision,
      note: trimmedNote || undefined,
    });

    pendingRef.current = false;
    setPending(null);
    setRejectOpen(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }
    toast.success("Decision sent. The owner has been told.");
    router.refresh();
  }

  function handleApprove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void decide("approve");
  }

  return (
    <section
      aria-labelledby="review-heading"
      className="rounded-panel bg-card p-7 sm:p-9"
    >
      <h2 id="review-heading" className="font-display text-4xl leading-tight">
        Review the owner&apos;s answers.
      </h2>
      <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">
        Compare each answer with yours. Approve only if they match.
      </p>

      <ol className="mt-7 flex flex-col gap-4">
        {review.questions.map((question) => (
          <li
            key={question.id}
            className="rounded-card border border-border bg-background p-5"
          >
            <p className="mb-2 font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
              Question {question.position}
            </p>
            <p className="font-semibold">{question.prompt}</p>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
                  Owner&apos;s answer
                </dt>
                <dd className="mt-1 break-words text-base">
                  {question.ownerAnswer ?? (
                    <span className="text-muted-foreground">No answer</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
                  Your answer
                </dt>
                <dd className="mt-1 break-words text-base">
                  {question.expectedAnswer}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>

      <form onSubmit={handleApprove} className="mt-7 flex flex-col gap-6">
        <Field
          id="review-note"
          label="Note for the owner"
          labelClassName="sr-only"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Optional note for the owner. Don't include your expected answer."
          maxLength={200}
          autoComplete="off"
          disabled={pending !== null}
        />

        {error ? (
          <div
            role="alert"
            className="rounded-card bg-rose px-4 py-3 text-sm text-destructive"
          >
            {error}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <AppButton
            type="submit"
            variant="dark"
            arrow
            disabled={pending !== null}
          >
            {pending === "approve" ? (
              <>
                <LoadingSpinner decorative className="mr-2" />
                Please wait…
              </>
            ) : (
              "Approve answers"
            )}
          </AppButton>
          <AppButton
            type="button"
            variant="ghost"
            disabled={pending !== null}
            onClick={() => setRejectOpen(true)}
          >
            {pending === "reject" ? (
              <>
                <LoadingSpinner decorative className="mr-2" />
                Please wait…
              </>
            ) : (
              "Reject answers"
            )}
          </AppButton>
        </div>
      </form>

      <AlertDialog
        open={rejectOpen}
        onOpenChange={(open) => pending === null && setRejectOpen(open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject these answers?</AlertDialogTitle>
            <AlertDialogDescription>
              The owner can try again if they have attempts left.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending !== null}>
              Keep reviewing
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={pending !== null}
              onClick={(event) => {
                event.preventDefault();
                void decide("reject");
              }}
            >
              Reject answers
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function StatusCard({ review }: FinderReviewScreenProps) {
  const attempt = review.latestAttempt;

  if (review.screenState === "approved") {
    return (
      <section className="rounded-panel bg-card p-7 sm:p-9" role="status">
        <Chip variant="success">Approved</Chip>
        <h2 className="mt-5 font-display text-4xl leading-tight">
          You approved these answers.
        </h2>
        <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">
          The owner has been told.
        </p>
      </section>
    );
  }

  if (review.screenState === "exhausted") {
    return (
      <section className="rounded-panel bg-card p-7 sm:p-9" role="status">
        <h2 className="font-display text-4xl leading-tight">
          You rejected three sets of answers.
        </h2>
        <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">
          The owner has used all their attempts, so this match can&apos;t be
          verified.
        </p>
      </section>
    );
  }

  if (review.screenState === "rejected") {
    return (
      <section className="rounded-panel bg-card p-7 sm:p-9" role="status">
        <h2 className="font-display text-4xl leading-tight">
          You rejected these answers.
        </h2>
        <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">
          The owner can try again. They have{" "}
          {attemptsText(review.attempts.left)} left.
        </p>
        {attempt?.reviewNote ? (
          <p className="mt-5 rounded-card bg-background px-4 py-3 text-sm leading-6">
            {attempt.reviewNote}
          </p>
        ) : null}
      </section>
    );
  }

  // waiting: the owner has not sent answers yet
  return (
    <section className="rounded-panel bg-card p-7 sm:p-9" role="status">
      <h2 className="font-display text-4xl leading-tight">
        The owner hasn&apos;t sent answers yet.
      </h2>
      <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">
        We will show their answers here when they send them.
      </p>
    </section>
  );
}

export function FinderReviewScreen({ review }: FinderReviewScreenProps) {
  return (
    <main className="mx-auto w-full max-w-[1440px] px-5 pb-12 pt-8 sm:px-8 min-[1440px]:px-20 min-[1440px]:pb-16 min-[1440px]:pt-10">
      <header className="mb-7">
        <Pill className="mb-5">Step 04 · Ownership</Pill>
        <h1 className="max-w-[650px] font-display text-[52px] leading-[0.94] tracking-[-0.03em] sm:text-[64px] min-[1100px]:text-[76px]">
          {review.foundReport.title}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {review.foundReport.categoryName ? (
            <Chip variant="neutral">{review.foundReport.categoryName}</Chip>
          ) : null}
          <Chip variant="neutral">{review.reference}</Chip>
        </div>
      </header>

      {review.screenState === "review" ? (
        <ReviewForm review={review} />
      ) : (
        <StatusCard review={review} />
      )}
    </main>
  );
}
