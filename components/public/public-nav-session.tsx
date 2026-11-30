import { auth } from "@clerk/nextjs/server";

import { PublicNav } from "@/components/public/public-nav";

export async function PublicNavSession() {
  const { userId } = await auth();
  return <PublicNav isSignedIn={Boolean(userId)} />;
}
