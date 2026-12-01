"use client";

import { Logo } from "@/components/brand/logo";
import { AppButton } from "@/components/brand/app-button";
import { Pill } from "@/components/brand/pill";

export type AutosaveState = "idle" | "saving" | "saved" | "error";

interface WizardTopBarProps {
  type: "LOST" | "FOUND";
  state: AutosaveState;
  savedAt: Date | null;
  onSaveAndExit: () => void;
  onRetry: () => void;
}

export function WizardTopBar({
  type,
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
      <div
        className={
          type === "FOUND"
            ? "flex flex-wrap items-center justify-end gap-3 sm:gap-6"
            : "flex items-center gap-3 sm:gap-6"
        }
      >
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
        {type === "FOUND" ? (
          <Pill className="font-mono text-[8px] sm:text-[10px]">
            REPORTING A FOUND ITEM
          </Pill>
        ) : null}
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
