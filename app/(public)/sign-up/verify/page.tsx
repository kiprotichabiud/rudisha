import { Suspense } from "react";
import { ClerkLoaded } from "@clerk/nextjs";

import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <main
          className="grid min-h-screen place-items-center bg-background"
          aria-busy="true"
        >
          <LoadingSpinner
            label="Loading email verification"
            className="size-8"
          />
        </main>
      }
    >
      <ClerkLoaded>
        <VerifyEmailForm />
      </ClerkLoaded>
    </Suspense>
  );
}
