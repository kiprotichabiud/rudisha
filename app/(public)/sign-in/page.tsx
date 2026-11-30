import { Suspense } from "react";
import { ClerkLoaded } from "@clerk/nextjs";

import { SignInForm } from "@/components/auth/sign-in-form";

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-background" aria-busy="true" />
      }
    >
      <ClerkLoaded>
        <SignInForm />
      </ClerkLoaded>
    </Suspense>
  );
}
