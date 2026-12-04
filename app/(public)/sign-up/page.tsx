import { Suspense } from "react";
import { ClerkLoaded } from "@clerk/nextjs";

import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { SignUpForm } from "@/components/auth/sign-up-form";

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <main
          className="grid min-h-screen place-items-center bg-background"
          aria-busy="true"
        >
          <LoadingSpinner label="Loading sign up" className="size-8" />
        </main>
      }
    >
      <ClerkLoaded>
        <SignUpForm />
      </ClerkLoaded>
    </Suspense>
  );
}
