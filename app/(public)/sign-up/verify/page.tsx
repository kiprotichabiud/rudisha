import { Suspense } from "react";
import { ClerkLoaded } from "@clerk/nextjs";

import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-background" aria-busy="true" />
      }
    >
      <ClerkLoaded>
        <VerifyEmailForm />
      </ClerkLoaded>
    </Suspense>
  );
}
