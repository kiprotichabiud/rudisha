import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-5 py-12 sm:px-8 sm:py-20">
      <Link
        className="text-sm font-semibold text-rust hover:underline"
        href="/sign-up"
      >
        Back to sign up
      </Link>
      <p className="mt-10 font-mono text-xs tracking-[0.14em] text-muted-foreground">
        RUDISHA · NAIROBI PILOT
      </p>
      <h1 className="mt-3 font-display text-5xl">Privacy</h1>
      <p className="mt-6 rounded-card bg-accent p-5 text-sm leading-6 text-rust">
        Pilot information only — a full privacy policy has not yet been
        approved.
      </p>
      <div className="mt-8 space-y-5 text-muted-foreground">
        <p>
          Rudisha uses Clerk to manage sign-in, accounts, and sessions. Public
          item cards are limited to a generic title, category, area, and day.
          Descriptions, exact locations, identifying details, photos, and
          verification information are kept private from public and unverified
          views.
        </p>
        <p>
          Rudisha is a Nairobi lost-and-found pilot. This page describes product
          privacy rules; it does not yet explain all processing, retention, or
          legal rights and is not a complete privacy notice.
        </p>
      </div>
      <Link
        className="mt-8 inline-block font-semibold text-rust hover:underline"
        href="/terms"
      >
        Read the terms summary
      </Link>
    </main>
  );
}
