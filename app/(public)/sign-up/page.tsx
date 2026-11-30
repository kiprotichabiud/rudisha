import { Suspense } from "react";
import { ClerkLoaded } from "@clerk/nextjs";

import { SignUpForm } from "@/components/auth/sign-up-form";

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-background" aria-busy="true" />
      }
    >
      <ClerkLoaded>
        <SignUpForm />
      </ClerkLoaded>
    </Suspense>
  );
}
