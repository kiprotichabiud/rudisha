"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { AppButton } from "@/components/brand/app-button";
import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { AreaPicker } from "@/components/onboarding/area-picker";
import { ChoiceCard } from "@/components/onboarding/choice-card";
import {
  completeOnboarding,
  type OnboardingIntent,
} from "@/app/(app)/onboarding/actions";

export function OnboardingForm() {
  const router = useRouter();
  const [areas, setAreas] = useState<string[]>([]);
  const [pendingIntent, setPendingIntent] = useState<OnboardingIntent | null>(
    null,
  );
  const [saveFailed, setSaveFailed] = useState(false);

  async function finish(intent: OnboardingIntent) {
    setPendingIntent(intent);
    setSaveFailed(false);

    try {
      const path = await completeOnboarding({ areas, intent });
      router.replace(path);
    } catch {
      setSaveFailed(true);
      setPendingIntent(null);
    }
  }

  const saving = pendingIntent !== null;

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2">
        <ChoiceCard
          variant="lost"
          label="01 · LOST"
          heading="I lost something"
          text="Tell us what went missing and where. We will watch for it every hour."
          onSelect={() => void finish("lost")}
          disabled={saving}
          busy={pendingIntent === "lost"}
        />
        <ChoiceCard
          variant="found"
          label="02 · FOUND"
          heading="I found something"
          text="Post it safely. Private details stay hidden until the owner proves it is theirs."
          onSelect={() => void finish("found")}
          disabled={saving}
          busy={pendingIntent === "found"}
        />
      </div>

      <div className="mt-10">
        <AreaPicker onChange={setAreas} disabled={saving} />
      </div>

      {saveFailed ? (
        <p
          role="alert"
          className="mt-8 rounded-card bg-rose px-5 py-4 text-sm text-destructive"
        >
          We couldn&apos;t save that. Try again.
        </p>
      ) : null}

      <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
        <AppButton
          type="button"
          variant="dark"
          arrow
          disabled={saving}
          onClick={() => void finish("dashboard")}
        >
          {pendingIntent === "dashboard" ? (
            <>
              <LoadingSpinner decorative className="mr-2" />
              Saving…
            </>
          ) : (
            "Go to my dashboard"
          )}
        </AppButton>
        <AppButton
          type="button"
          variant="ghost"
          disabled={saving}
          onClick={() => void finish("skip")}
        >
          {pendingIntent === "skip" ? (
            <>
              <LoadingSpinner decorative className="mr-2" />
              Saving…
            </>
          ) : (
            "Skip for now"
          )}
        </AppButton>
      </div>
    </>
  );
}
