"use client";

import { HandleSSOCallback } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import {
  AFTER_SIGN_IN_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
} from "@/lib/auth-routes";

export default function SsoCallbackPage() {
  const router = useRouter();
  return (
    <main className="grid min-h-screen place-items-center bg-background">
      <HandleSSOCallback
        navigateToApp={({ decorateUrl }) =>
          router.replace(decorateUrl(AFTER_SIGN_IN_PATH))
        }
        navigateToSignIn={() => router.replace(SIGN_IN_PATH)}
        navigateToSignUp={() =>
          router.replace(`${SIGN_UP_PATH}?oauth=continue`)
        }
      />
    </main>
  );
}
