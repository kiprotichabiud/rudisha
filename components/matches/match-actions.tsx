"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { AppButton } from "@/components/brand/app-button";
import { LoadingSpinner } from "@/components/brand/loading-spinner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  claimMatchAction,
  dismissMatchAction,
} from "@/app/(app)/(shell)/matches/actions";

export function MatchActions({
  matchId,
  heading,
}: {
  matchId: string;
  heading: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function claim() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError(null);
    let result;
    try {
      result = await claimMatchAction(matchId);
    } catch {
      result = {
        ok: false as const,
        message: "We couldn't claim this match. Please try again.",
      };
    }
    pendingRef.current = false;
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    toast.success("Claimed. We have told the finder.");
    router.refresh();
  }

  async function dismiss() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError(null);
    let result;
    try {
      result = await dismissMatchAction(matchId);
    } catch {
      result = {
        ok: false as const,
        message: "We couldn't dismiss this match. Please try again.",
      };
    }
    pendingRef.current = false;
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setDialogOpen(false);
    router.push("/dashboard?dismissed=1");
  }

  return (
    <section className="rounded-panel bg-foreground p-6 text-background sm:p-[26px]">
      <h2 className="font-display text-[28px]">{heading}</h2>
      <p className="mt-2 text-sm leading-6 text-background/75">
        Claiming is free. The finder never sees your contact details.
      </p>
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-card bg-rose px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-col gap-3 min-[1100px]:flex-row min-[1100px]:items-center">
        <AppButton
          type="button"
          disabled={pending}
          onClick={claim}
          arrow
          size="compact"
          className="min-[1100px]:flex-1"
        >
          {pending ? (
            <>
              <LoadingSpinner decorative className="mr-2" />
              Please wait…
            </>
          ) : (
            "This is mine, claim it"
          )}
        </AppButton>
        <AlertDialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <AlertDialogTrigger
            disabled={pending}
            className="inline-flex h-[46px] items-center justify-center rounded-full border border-background/50 px-5 text-sm font-semibold text-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 min-[1100px]:flex-1"
          >
            Not mine
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Not your item?</AlertDialogTitle>
              <AlertDialogDescription>
                We won&apos;t suggest this one again.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                disabled={pending}
                onClick={(event) => {
                  event.preventDefault();
                  void dismiss();
                }}
              >
                {pending ? (
                  <>
                    <LoadingSpinner decorative className="mr-2" />
                    Please wait…
                  </>
                ) : (
                  "Yes, not mine"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </section>
  );
}
