import { Suspense } from "react";
import type { ReactNode } from "react";

import { PublicFooter } from "@/components/public/public-footer";
import { PublicNav } from "@/components/public/public-nav";
import { PublicNavSession } from "@/components/public/public-nav-session";

export default async function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <Suspense fallback={<PublicNav isSignedIn={false} />}>
        <PublicNavSession />
      </Suspense>
      {children}
      <PublicFooter />
    </>
  );
}
