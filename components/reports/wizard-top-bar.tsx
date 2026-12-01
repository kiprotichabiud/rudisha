"use client";

import { Logo } from "@/components/brand/logo";
import { AppButton } from "@/components/brand/app-button";

export type AutosaveState = "idle" | "saving" | "saved" | "error";

interface WizardTopBarProps {
  state: AutosaveState;
  savedAt: Date | null;
  onSaveAndExit: () => void;
  onRetry: () => void;
}

export function WizardTopBar({
  state,
  savedAt,
  onSaveAndExit,
  onRetry,
}: WizardTopBarProps) {
  const time = savedAt
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Nairobi",
        hour: "2-digit",
        minute: "2-digit",
      }).format(savedAt)
    : "";

  return (
    <header className="mx-auto flex min-h-[96px] w-full max-w-[1440px] items-center justify-between gap-4">
      <Logo />
      <div className="flex items-center gap-3 sm:gap-6">
        <div className="min-w-[115px] text-right font-mono text-[10px] tracking-[0.1em] text-muted-foreground uppercase sm:text-xs">
          {state === "saving" ? (
            <span role="status" aria-live="polite">
              SAVING…
            </span>
          ) : state === "saved" ? (
            <span role="status" aria-live="polite">
              AUTOSAVED · {time}
            </span>
          ) : state === "error" ? (
            <button
              type="button"
              onClick={onRetry}
              className="text-destructive underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
            >
              NOT SAVED · TRY AGAIN
            </button>
          ) : null}
        </div>
        <AppButton
          type="button"
          variant="ghost"
          size="compact"
          onClick={onSaveAndExit}
        >
          Save &amp; exit
        </AppButton>
      </div>
    </header>
  );
}
