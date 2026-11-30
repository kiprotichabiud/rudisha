import { Suspense } from "react";
import { ClerkLoaded } from "@clerk/nextjs";

import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-background" aria-busy="true" />
      }
    >
      <ClerkLoaded>
        <ForgotPasswordForm />
      </ClerkLoaded>
    </Suspense>
  );
}
