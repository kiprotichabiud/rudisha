import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { Chip } from "@/components/brand/chip";
import { Logo } from "@/components/brand/logo";

const recentReturns = [
  { item: "Blue Jansport backpack", detail: "Handed back in CBD · 2 h ago" },
  { item: "Student ID card", detail: "Handed back in Kilimani · yesterday" },
  { item: "House keys, red tag", detail: "Handed back in Westlands · Sat" },
];

export function AuthSplitLayout({
  children,
  footer,
}: {
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="flex min-h-screen bg-background">
      <section className="flex w-full flex-col px-6 py-8 sm:px-12 sm:py-10 lg:w-1/2 lg:px-16 xl:px-24 xl:py-14">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-[528px]">{children}</div>
        </div>
        {footer ? <footer className="mt-auto">{footer}</footer> : null}
      </section>
      <aside className="hidden w-1/2 flex-col justify-between bg-green p-16 text-background lg:flex">
        <div>
          <p className="font-mono text-xs tracking-[0.14em] text-background/70">
            (01) WHY JOIN
          </p>
          <h2 className="mt-8 max-w-[540px] font-display text-6xl leading-[0.98] tracking-[-0.04em] xl:text-[72px]">
            Every lost thing has a <span className="text-mint">way home.</span>
          </h2>
          <p className="sr-only">Recent returns</p>
          <div className="mt-10 space-y-4">
            {recentReturns.map((item) => (
              <article
                key={item.item}
                className="flex items-center gap-4 rounded-card bg-background/10 p-4"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-input bg-mint text-green">
                  <Check aria-hidden="true" className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{item.item}</p>
                  <p className="mt-1 text-sm text-background/70">
                    {item.detail}
                  </p>
                </div>
                <Chip variant="success" className="shrink-0">
                  RETURNED
                </Chip>
              </article>
            ))}
          </div>
        </div>
        <p className="font-mono text-[11px] tracking-[0.12em] text-background/60">
          SAMPLE DATA · HANDED BACK THIS WEEK
        </p>
      </aside>
    </main>
  );
}
