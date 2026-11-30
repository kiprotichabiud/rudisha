import Link from "next/link";

export default function TermsPage() {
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
      <h1 className="mt-3 font-display text-5xl">Terms</h1>
      <p className="mt-6 rounded-card bg-accent p-5 text-sm leading-6 text-rust">
        Pilot information only — final terms have not yet been approved.
      </p>
      <div className="mt-8 space-y-5 text-muted-foreground">
        <p>
          Rudisha helps people who lost an item connect with people who found
          it. Match suggestions are not guarantees. Users arrange handovers in
          person; Rudisha does not provide delivery, payment, rewards, or a
          staffed help desk.
        </p>
        <p>
          Use the service to report and return items honestly. Keep private
          identifying details out of public listings, and arrange any meeting
          with care. The Nairobi pilot currently covers Westlands, CBD,
          Kilimani, Kasarani, Karen, Eastleigh, Ngong Rd, and South B.
        </p>
        <p>
          This short description reflects the current product scope, not a
          complete or legally approved agreement. Do not rely on it as final
          terms of service.
        </p>
      </div>
      <Link
        className="mt-8 inline-block font-semibold text-rust hover:underline"
        href="/privacy"
      >
        Read the privacy summary
      </Link>
    </main>
  );
}
