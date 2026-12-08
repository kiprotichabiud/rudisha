import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { ONBOARDING_PATH } from "@/lib/auth-routes";

export default function ProtectedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-background" />}>
      <OnboardingGate>{children}</OnboardingGate>
    </Suspense>
  );
}

async function OnboardingGate({ children }: { children: ReactNode }) {
  await connection();
  await auth.protect();
  const user = await currentUser();

  if (user?.publicMetadata.onboardingComplete !== true) {
    redirect(ONBOARDING_PATH);
  }

  return children;
}
