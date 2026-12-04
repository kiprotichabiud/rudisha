"use client";

import { ArrowRight } from "lucide-react";

import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { cn } from "@/lib/utils";

interface ChoiceCardProps {
  variant: "lost" | "found";
  label: string;
  heading: string;
  text: string;
  onSelect: () => void;
  disabled?: boolean;
  busy?: boolean;
}

export function ChoiceCard({
  variant,
  label,
  heading,
  text,
  onSelect,
  disabled = false,
  busy = false,
}: ChoiceCardProps) {
  const isFound = variant === "found";

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-busy={busy}
      className={cn(
        "group flex min-h-72 w-full flex-col items-start rounded-panel p-7 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-70 sm:p-9 motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-1",
        isFound ? "bg-deep text-background" : "bg-accent text-foreground",
      )}
    >
      <span
        className={cn(
          "font-mono text-xs tracking-[0.12em] uppercase",
          isFound ? "text-background/70" : "text-rust",
        )}
      >
        {label}
      </span>
      <span className="mt-8 font-display text-4xl leading-none sm:text-5xl">
        {heading}
      </span>
      <span
        className={cn(
          "mt-4 max-w-md text-base leading-7 sm:text-lg",
          isFound ? "text-background/80" : "text-muted-foreground",
        )}
      >
        {text}
      </span>
      <span
        className={cn(
          "mt-auto flex h-12 min-w-12 items-center justify-center gap-2 rounded-full px-3 transition-transform group-hover:translate-x-1",
          isFound ? "bg-mint text-green" : "bg-foreground text-background",
        )}
      >
        {busy ? (
          <>
            <LoadingSpinner decorative className="size-4" />
            <span>Saving…</span>
          </>
        ) : (
          <ArrowRight aria-hidden="true" className="h-5 w-5" />
        )}
      </span>
    </button>
  );
}
