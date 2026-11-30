import { Suspense } from "react";
import { UserButton } from "@clerk/nextjs";
import { auth, currentUser } from "@clerk/nextjs/server";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 xl:px-20">
          Loading dashboard…
        </main>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  await auth.protect();
  const user = await currentUser();

  return (
    <main className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-16 sm:px-8 xl:px-20">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
          Rudisha
        </p>
        <h1 className="mt-3 font-display text-5xl">Dashboard</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Welcome{user?.firstName ? `, ${user.firstName}` : ""}.
        </p>
        <p className="mt-2 text-muted-foreground">
          Your cases will appear here.
        </p>
      </div>
      <UserButton />
      {/* Placeholder until the dashboard feature is built. */}
    </main>
  );
}
