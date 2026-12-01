import Link from "next/link";

import { AppButton } from "@/components/brand/app-button";
import { Pill } from "@/components/brand/pill";
import { REPORT_FOUND_PATH, REPORT_LOST_PATH } from "@/lib/auth-routes";

export function ClosingCtaSection() {
  return (
    <section className="px-5 py-24 sm:px-8 lg:px-20 lg:py-32">
      <div className="mx-auto max-w-[1200px] rounded-panel bg-paper px-6 py-14 text-center sm:px-12 sm:py-20">
        <Pill>START WITH A REPORT</Pill>
        <h2 className="mx-auto mt-6 max-w-[760px] font-display text-4xl leading-[1.04] tracking-[-0.045em] sm:text-6xl">
          Lost something today?
          <br />
          <span className="text-rust">Start here.</span>
        </h2>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <AppButton asChild arrow>
            <Link href={REPORT_LOST_PATH}>I lost something</Link>
          </AppButton>
          <AppButton asChild variant="ghost">
            <Link href={REPORT_FOUND_PATH}>I found something</Link>
          </AppButton>
        </div>
      </div>
    </section>
  );
}
