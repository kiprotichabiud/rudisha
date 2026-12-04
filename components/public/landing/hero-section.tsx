import Link from "next/link";

import { AppButton } from "@/components/brand/app-button";
import { Pill } from "@/components/brand/pill";
import { HeroBackground } from "@/components/public/landing/hero-background";
import { MatchPhoneMock } from "@/components/public/landing/phone-mock";
import { REPORT_FOUND_PATH, REPORT_LOST_PATH } from "@/lib/auth-routes";

export function HeroSection() {
  return (
    <section className="relative isolate overflow-hidden px-5 pb-24 pt-8 sm:px-8 lg:min-h-[680px] lg:px-20 lg:pb-28 lg:pt-16">
      <HeroBackground />
      <div className="mx-auto grid max-w-[1280px] items-center gap-16 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="relative z-10">
          <Pill>NEW · MATCHING RUNS EVERY HOUR</Pill>
          <h1 className="mt-7 max-w-[660px]  text-[clamp(3rem,8vw,6.75rem)] leading-[0.94] tracking-[-0.055em] font-display">
            Lost it.
            <br />
            Found it.
            <br />
            <span className="font-display text-rust">Handed back.</span>
          </h1>
          <p className="mt-6 max-w-[520px] text-lg leading-8 text-muted-foreground">
            Rudisha helps Nairobi reconnect lost items with the people who found
            them, with privacy at every step.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <AppButton asChild arrow>
              <Link href={REPORT_LOST_PATH}>I lost something</Link>
            </AppButton>
            <AppButton asChild variant="ghost">
              <Link href={REPORT_FOUND_PATH}>I found something</Link>
            </AppButton>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 font-mono text-[10px] tracking-[0.06em] text-muted-foreground uppercase">
            {[
              "Private by default",
              "Hourly match suggestions",
              "Code-sealed handovers",
            ].map((label) => (
              <li className="flex items-center gap-2" key={label}>
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-primary"
                />
                {label}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative z-10 px-2 sm:px-8 lg:px-0">
          <MatchPhoneMock />
        </div>
      </div>
    </section>
  );
}
