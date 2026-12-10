"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { regenerateHandoverCodeAction } from "@/app/(match)/matches/[id]/handover/actions";
import { AppButton } from "@/components/brand/app-button";
import { Chip } from "@/components/brand/chip";
import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { Pill } from "@/components/brand/pill";
import { HandoverCountdown } from "@/components/handover/handover-countdown";
import { OneTimeCodeDisplay } from "@/components/handover/one-time-code-display";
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
import type { getHandoverForParty } from "@/server/services/handover";

type OwnerHandover = Extract<
  Awaited<ReturnType<typeof getHandoverForParty>>,
  { role: "owner" }
>;

interface OwnerHandoverScreenProps {
  handover: OwnerHandover;
}

function ItemDetails({ handover }: OwnerHandoverScreenProps) {
  const { foundReport } = handover;
  const locationNow =
    foundReport.itemLocation === "WITH_FINDER"
      ? "With the finder"
      : foundReport.itemLocation === "LEFT_AT_PLACE" &&
          foundReport.itemLocationNote
        ? `Left at ${foundReport.itemLocationNote}`
        : null;
  const rows = [
    ["Description", foundReport.description],
    ["Brand", foundReport.brand],
    ["Colour", foundReport.color],
    ["Marks", foundReport.distinguishingMarks],
    ["Serial or IMEI", foundReport.identifiers],
    ["Found at", foundReport.specificPlace],
    ["Where it is now", locationNow],
  ].filter((row): row is [string, string] => Boolean(row[1]?.trim()));

  return (
    <section
      aria-labelledby="reported-item-heading"
      className="rounded-card bg-card p-6"
    >
      <p className="mb-3 font-mono text-[9px] tracking-[0.13em] text-muted-foreground uppercase">
        What the finder reported
      </p>
      <h2
        id="reported-item-heading"
        className="mb-4 font-display text-[25px] leading-tight"
      >
        {foundReport.title}
      </h2>
      {foundReport.photos.length ? (
        <div className="mb-5 grid grid-cols-3 gap-2">
          {foundReport.photos.map((photo, index) => (
            <Image
              key={photo.id}
              src={`/api/reports/${foundReport.id}/photos/${photo.id}`}
              alt={`Photo ${index + 1} of ${foundReport.title}`}
              width={160}
              height={120}
              unoptimized
              className="aspect-[4/3] h-auto w-full rounded-input object-cover"
            />
          ))}
        </div>
      ) : null}
      {rows.length ? (
        <dl className="space-y-3 border-t border-border pt-4">
          {rows.map(([label, value]) => (
            <div
              key={label}
              className="grid grid-cols-[110px_1fr] gap-3 text-sm leading-5"
            >
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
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

function BeforeSharingCard() {
  return (
    <section className="rounded-card bg-card p-6">
      <p className="mb-2 font-mono text-[9px] tracking-[0.13em] text-muted-foreground uppercase">
        Before you share the code
      </p>
      <p className="text-sm leading-5 text-foreground">
        Check the item is yours. Never share the code before you have seen it in
        your hands.
      </p>
    </section>
  );
}

function OwnerInstructions() {
  const steps = [
    "Message the finder and agree a public place to meet.",
    "Meet, and check the item really is yours.",
    "Only then, give the finder this code. They enter it in the app, which closes both reports.",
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

function CompletedScreen({ handover }: OwnerHandoverScreenProps) {
  return (
    <main className="mx-auto w-full max-w-[1280px] px-5 pb-16 pt-6 sm:px-8 lg:px-12 min-[1440px]:px-0">
      <Pill className="mb-5">STEP 05 · HANDOVER</Pill>
      <div className="max-w-[760px] rounded-panel bg-card p-8 sm:p-12">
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
        <p className="sr-only">Match reference {handover.reference}</p>
      </div>
    </main>
  );
}

export function OwnerHandoverScreen({ handover }: OwnerHandoverScreenProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [regenerateError, setRegenerateError] = useState<string | null>(null);
  const pendingRef = useRef(false);

  if (handover.screenState === "completed") {
    return <CompletedScreen handover={handover} />;
  }

  async function getNewCode() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setRegenerateError(null);

    let result;
    try {
      result = await regenerateHandoverCodeAction({ matchId: handover.id });
    } catch {
      result = {
        ok: false as const,
        message: "We couldn't create a new code. Please try again.",
      };
    }

    pendingRef.current = false;
    setPending(false);

    if (!result.ok) {
      setRegenerateError(result.message);
      return;
    }

    setDialogOpen(false);
    toast.success("New code ready. The old one no longer works.");
    router.refresh();
  }

  const hasUsableCode = handover.screenState === "ownerCode";
  const heading =
    handover.screenState === "ownerLocked"
      ? "This code has locked after too many wrong tries."
      : handover.screenState === "ownerExpired"
        ? "This code has expired."
        : null;

  return (
    <main className="mx-auto w-full max-w-[1280px] px-5 pb-16 pt-6 sm:px-8 lg:px-12 min-[1440px]:px-0">
      <Pill className="mb-5">STEP 05 · HANDOVER</Pill>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <h1 className="max-w-[760px] font-display text-[48px] leading-[0.96] tracking-[-0.035em] sm:text-[64px] lg:text-[76px]">
          Ownership verified.
          <br />
          <span className="text-rust">Time to collect it.</span>
        </h1>
        <Chip variant="success">VERIFIED</Chip>
      </div>

      <div className="grid items-start gap-6 min-[1100px]:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)] min-[1100px]:gap-8">
        <section
          aria-label="Your handover code and next steps"
          className="rounded-panel bg-card p-6 sm:p-9"
        >
          <p className="mb-4 font-mono text-[9px] tracking-[0.13em] text-muted-foreground uppercase">
            Your one-time handover code
          </p>
          {hasUsableCode && handover.handover.code ? (
            <>
              <OneTimeCodeDisplay code={handover.handover.code} />
              <HandoverCountdown
                codeExpiresAt={handover.handover.codeExpiresAt.toISOString()}
                initialCountdown={handover.handover.countdown}
              />
            </>
          ) : (
            <div
              role="status"
              className="rounded-card bg-background p-5 text-base font-semibold leading-6 text-foreground"
            >
              {heading}
            </div>
          )}

          <OwnerInstructions />
          <div className="mt-7 flex flex-wrap gap-3">
            <AppButton variant="primary" arrow disabled title="Coming soon">
              Open chat
            </AppButton>
            <AppButton
              variant="ghost"
              type="button"
              disabled={pending}
              onClick={() => {
                setRegenerateError(null);
                setDialogOpen(true);
              }}
            >
              Get a new code
            </AppButton>
          </div>

          <AlertDialog
            open={dialogOpen}
            onOpenChange={(open) => !pending && setDialogOpen(open)}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Get a new code?</AlertDialogTitle>
                <AlertDialogDescription>
                  The old code will stop working. You can do this up to 3 times.
                </AlertDialogDescription>
              </AlertDialogHeader>
              {regenerateError ? (
                <p
                  role="alert"
                  className="rounded-card bg-rose px-4 py-3 text-sm text-destructive"
                >
                  {regenerateError}
                </p>
              ) : null}
              <AlertDialogFooter>
                <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={pending}
                  onClick={(event) => {
                    event.preventDefault();
                    void getNewCode();
                  }}
                >
                  {pending ? (
                    <>
                      <LoadingSpinner decorative className="mr-2" />
                      Please wait…
                    </>
                  ) : (
                    "Get a new code"
                  )}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>

        <aside className="space-y-4">
          <SafeMeetingCard />
          <BeforeSharingCard />
          <ItemDetails handover={handover} />
        </aside>
      </div>
    </main>
  );
}
