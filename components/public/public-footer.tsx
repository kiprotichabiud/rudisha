import Link from "next/link";

import { Logo } from "@/components/brand/logo";

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
const currentYear = new Date().getFullYear();

export function PublicFooter() {
  return (
    <footer className="bg-foreground text-background">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-20">
        {/* Main footer */}
        <div className="flex flex-col gap-10 py-12 sm:py-16 lg:flex-row lg:items-start lg:justify-between">
          {/* Brand */}
          <div className="max-w-sm space-y-4">
            <Logo inverse />

            <p className="max-w-xs text-sm leading-6 text-background/60">
              Helping lost items find their way home. A simpler, safer way to
              reconnect people with what matters.
            </p>

            <span className="inline-flex items-center gap-2 rounded-full border border-background/15 px-3 py-1.5 text-xs text-background/70">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Nairobi· 2026
            </span>
          </div>

          {/* Navigation */}
          <div className="grid grid-cols-2 gap-10 sm:gap-16">
            <div className="space-y-4">
              <h3 className="text-xs font-semibold tracking-[0.15em] text-background/40 uppercase">
                Platform
              </h3>

              <nav className="flex flex-col gap-3 text-sm text-background/70">
                <Link
                  href="/"
                  className="transition-colors hover:text-background"
                >
                  Home
                </Link>
                <Link
                  href="/report-lost"
                  className="transition-colors hover:text-background"
                >
                  Report a lost item
                </Link>
                <Link
                  href="/report-found"
                  className="transition-colors hover:text-background"
                >
                  Report a found item
                </Link>
              </nav>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-semibold tracking-[0.15em] text-background/40 uppercase">
                Support
              </h3>

              <nav className="flex flex-col gap-3 text-sm text-background/70">
                <Link
                  href="/privacy"
                  className="transition-colors hover:text-background"
                >
                  Privacy
                </Link>
                <Link
                  href="/safety"
                  className="transition-colors hover:text-background"
                >
                  Safety guidelines
                </Link>

                {supportEmail && (
                  <a
                    href={`mailto:${supportEmail}`}
                    className="transition-colors hover:text-background"
                  >
                    Contact us
                  </a>
                )}
              </nav>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col gap-3 border-t border-background/10 py-5 text-xs text-background/40 sm:flex-row sm:items-center sm:justify-between">
          <p>© {currentYear} Rudisha. All rights reserved.</p>

          <p className="font-mono tracking-wide">
            MADE WITH PURPOSE · NAIROBI, KENYA
          </p>
        </div>
      </div>
    </footer>
  );
}
