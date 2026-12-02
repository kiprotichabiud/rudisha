import Link from "next/link";

import { AppButton } from "@/components/brand/app-button";
import { DashboardDateTime } from "@/components/dashboard/dashboard-date-time";
import { greeting } from "@/lib/dashboard";

export function DashboardGreetingRow({
  firstName,
  initialNow,
}: {
  firstName: string | null;
  initialNow: number;
}) {
  const name = firstName?.trim() ?? "";
  const salutation = greeting(new Date(initialNow));

  return (
    <section className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between md:gap-8">
      <div>
        <DashboardDateTime initialNow={initialNow} />
        <h1 className="mt-4 font-display text-5xl leading-[0.98] tracking-[-0.035em] sm:text-6xl min-[1024px]:text-[68px]">
          {salutation}
          {name ? <span className="text-rust">, {name}.</span> : "."}
        </h1>
      </div>

      <div className="flex flex-wrap items-center gap-3 pb-1">
        <AppButton asChild size="compact" arrow>
          <Link href="/reports/new/lost">Report lost</Link>
        </AppButton>
        <AppButton asChild variant="ghost" size="compact">
          <Link href="/reports/new/found">Post a found item</Link>
        </AppButton>
      </div>
    </section>
  );
}
