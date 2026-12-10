"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { enterHandoverCodeAction } from "@/app/(match)/matches/[id]/handover/actions";
import { OneTimeCodeInput } from "@/components/auth/one-time-code-input";
import { AppButton } from "@/components/brand/app-button";
import { Chip } from "@/components/brand/chip";
import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { Pill } from "@/components/brand/pill";
import type { getHandoverForParty } from "@/server/services/handover";

type FinderHandover = Extract<
  Awaited<ReturnType<typeof getHandoverForParty>>,
  { role: "finder" }
>;

interface FinderHandoverScreenProps {
  handover: FinderHandover;
}

function SafeMeetingCard() {
  return (
    <section className="rounded-card bg-accent p-6">
      <p className="mb-2 font-mono text-[9px] tracking-[0.13em] text-rust uppercase">
        Meet safely
      </p>
      <h2 className="mb-2 font-display text-[34px] leading-[1.02] text-rust">
        Agree a public place.
      </h2>
      <p className="text-sm leading-5 text-foreground">
        Choose somewhere busy and well lit, like a mall or a petrol station.
        Daylight is best.
      </p>
    </section>
  );
}

function BeforeHandoverCard() {
  return (
    <section className="rounded-card bg-card p-6">
      <p className="mb-2 font-mono text-[9px] tracking-[0.13em] text-muted-foreground uppercase">
        Before you hand it over
      </p>
      <p className="text-sm leading-5 text-foreground">
        Never hand the item over before the owner has shown you the code in
        person.
      </p>
    </section>
  );
}

function ConfirmationCard() {
  const checks = [
    "The code is only ever seen by the owner",
    "Five wrong tries lock it",
    "Contact details are never shared. Chat stays inside Rudisha.",
  ];

  return (
    <section className="rounded-card bg-green p-6 text-background">
      <p className="mb-3 font-mono text-[9px] tracking-[0.14em] text-mint uppercase">
        You confirm it
      </p>
      <ul className="space-y-3">
        {checks.map((check) => (
          <li key={check} className="flex gap-2 text-sm leading-5">
            <span aria-hidden="true" className="font-semibold text-mint">
              ✓
            </span>
            <span>{check}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FinderSteps() {
  const steps = [
    "Message the owner and agree a public place to meet.",
    "Hand over the item.",
    "Ask for the code and enter it here.",
  ];

  return (
    <ol className="mt-6 space-y-3">
      {steps.map((step, index) => (
        <li key={step} className="flex items-start gap-3 text-sm leading-5">
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-secondary font-mono text-[10px] text-foreground">
            {index + 1}
          </span>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}

function CompletedScreen({ reference }: { reference: string }) {
  return (
    <main className="mx-auto w-full max-w-[1280px] px-5 pb-16 pt-6 sm:px-8 lg:px-12 min-[1440px]:px-0">
      <Pill className="mb-5">STEP 05 · HANDOVER</Pill>
      <section className="max-w-[760px] rounded-panel bg-card p-8 sm:p-12">
        <Chip variant="success" className="mb-5">
          COMPLETE
        </Chip>
        <h1 className="font-display text-[48px] leading-[0.98] tracking-[-0.03em] sm:text-[64px]">
          Handed over.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-6 text-muted-foreground">
          The handover is complete. Both reports are now closed.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <AppButton variant="dark" arrow disabled title="Coming soon">
            See the summary
          </AppButton>
          <AppButton asChild variant="ghost">
            <Link href="/dashboard">Back to dashboard</Link>
          </AppButton>
        </div>
        <p className="sr-only">Match reference {reference}</p>
      </section>
    </main>
  );
}

// Proposed finder layout: there is no Figma frame for this screen.
export function FinderHandoverScreen({ handover }: FinderHandoverScreenProps) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingRef = useRef(false);

  if (handover.screenState === "completed") {
    return <CompletedScreen reference={handover.reference} />;
  }

  const locked = handover.screenState === "finderLocked";
  const expired = handover.screenState === "finderExpired";

  async function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current || locked || expired) return;

    pendingRef.current = true;
    setPending(true);
    setError(null);

    let result;
    try {
      result = await enterHandoverCodeAction({
        matchId: handover.id,
        code,
      });
    } catch {
      result = {
        ok: false as const,
        message: "We couldn't confirm the handover. Please try again.",
      };
    }

    if (!result.ok) {
      pendingRef.current = false;
      setPending(false);
      setError(result.message);
      return;
    }

    if (result.state === "wrongCode") {
      pendingRef.current = false;
      setPending(false);
      setCode("");
      setError(`That code isn't right. ${result.triesLeft} tries left.`);
      window.requestAnimationFrame(() => {
        document.getElementById("one-time-code-0")?.focus();
      });
      return;
    }

    if (result.state === "locked" || result.state === "expired") {
      setCode("");
      router.refresh();
      return;
    }

    toast.success("Handed over. Thank you!");
    router.refresh();
  }

  return (
    <main className="mx-auto w-full max-w-[1280px] px-5 pb-16 pt-6 sm:px-8 lg:px-12 min-[1440px]:px-0">
      <Pill className="mb-5">STEP 05 · HANDOVER</Pill>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <h1 className="max-w-[760px] font-display text-[48px] leading-[0.96] tracking-[-0.035em] sm:text-[64px] lg:text-[76px]">
          You approved them.
          <br />
          <span className="text-rust">Time to hand it back.</span>
        </h1>
        <Chip variant="success">APPROVED</Chip>
      </div>

      <div className="grid items-start gap-6 min-[1100px]:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)] min-[1100px]:gap-8">
        <section
          aria-label="Confirm the handover"
          className="rounded-panel bg-card p-6 sm:p-9"
        >
          <p className="mb-6 font-mono text-[10px] tracking-[0.13em] text-muted-foreground uppercase">
            Enter the owner&apos;s code
          </p>
          {locked || expired ? (
            <div
              role="status"
              className="rounded-card bg-background p-5 text-base font-semibold leading-6 text-foreground"
            >
              {locked
                ? "This code has locked. Ask the owner for a new one."
                : "This code has expired. Ask the owner for a new one."}
            </div>
          ) : (
            <form onSubmit={submitCode} noValidate>
              <>
                <OneTimeCodeInput
                  value={code}
                  onChange={setCode}
                  label="Owner's handover code"
                  error={Boolean(error)}
                  errorMessageId={error ? "handover-code-error" : undefined}
                  disabled={pending}
                />
                <p className="mt-4 text-sm leading-5 text-muted-foreground">
                  Only ask for the code when you are handing the item over.
                </p>
                {error ? (
                  <p
                    id="handover-code-error"
                    role="alert"
                    className="mt-4 rounded-card bg-rose px-4 py-3 text-sm text-destructive"
                  >
                    {error}
                  </p>
                ) : null}
                <AppButton
                  type="submit"
                  variant="dark"
                  arrow
                  disabled={pending}
                  className="mt-6 w-full sm:w-auto"
                >
                  {pending ? (
                    <>
                      <LoadingSpinner decorative className="mr-2" />
                      Please wait…
                    </>
                  ) : (
                    "Confirm handover"
                  )}
                </AppButton>
              </>
            </form>
          )}

          <FinderSteps />
        </section>

        <aside className="space-y-4">
          <SafeMeetingCard />
          <BeforeHandoverCard />
          <ConfirmationCard />
        </aside>
      </div>
    </main>
  );
}
