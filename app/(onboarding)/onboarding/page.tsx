import { connection } from "next/server";
import { Suspense } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { Logo } from "@/components/brand/logo";
import { Pill } from "@/components/brand/pill";
import { StepBars } from "@/components/auth/step-bars";
import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { AFTER_ONBOARDING_PATH } from "@/lib/auth-routes";

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-16 sm:px-8 xl:px-20">
          <LoadingSpinner label="Loading setup" />
          <span aria-hidden="true">Loading setup…</span>
        </main>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}

async function OnboardingContent() {
  await connection();
  await auth.protect();
  const user = await currentUser();

  if (user?.publicMetadata.onboardingComplete === true) {
    redirect(AFTER_ONBOARDING_PATH);
  }

  return (
    <main className="min-h-screen bg-background px-5 py-7 sm:px-8 xl:px-20">
      <header className="mx-auto flex w-full max-w-[1440px] items-center justify-between">
        <Logo />
        <Pill>
          <span className="sm:hidden">STEP 3 OF 3</span>
          <span className="hidden sm:inline">STEP 3 OF 3 · YOUR SETUP</span>
        </Pill>
      </header>

      <div className="mx-auto w-full max-w-[1280px] pb-16 pt-12 sm:pt-16">
        <div className="mb-8 flex justify-center">
          <StepBars currentStep={3} label="Onboarding progress" />
        </div>
        <h1 className="mb-10 text-center font-display text-5xl leading-none sm:mb-14 sm:text-6xl lg:text-7xl">
          <span className="block">What brings you</span>
          <span className="mt-2 block text-rust">here today?</span>
        </h1>
        <OnboardingForm />
      </div>
    </main>
  );
}
