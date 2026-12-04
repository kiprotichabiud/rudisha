import { Suspense } from "react";
import { ClerkLoaded } from "@clerk/nextjs";

import { LoadingSpinner } from "@/components/brand/loading-spinner";
import { SignInForm } from "@/components/auth/sign-in-form";

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <main
          className="grid min-h-screen place-items-center bg-background"
          aria-busy="true"
        >
          <LoadingSpinner label="Loading sign in" className="size-8" />
        </main>
      }
    >
      <ClerkLoaded>
        <SignInForm />
      </ClerkLoaded>
    </Suspense>
  );
}
