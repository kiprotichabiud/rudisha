import { Suspense } from "react";
import { ClerkLoaded } from "@clerk/nextjs";

import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <main
          className="grid min-h-screen place-items-center bg-background"
          aria-busy="true"
        >
          <LoadingSpinner
            label="Loading password recovery"
            className="size-8"
          />
        </main>
      }
    >
      <ClerkLoaded>
        <ForgotPasswordForm />
      </ClerkLoaded>
    </Suspense>
  );
}
