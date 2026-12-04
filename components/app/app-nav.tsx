"use client";

import { useClerk } from "@clerk/nextjs";
import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Logo } from "@/components/brand/logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { appNavItems } from "@/lib/nav";
import { cn } from "@/lib/utils";

interface AppNavProps {
  firstName: string | null;
  email: string | null;
  unreadMatches?: number;
}

export function AppNav({ firstName, email, unreadMatches = 0 }: AppNavProps) {
  const pathname = usePathname();
  const { signOut } = useClerk();
  const [menuOpen, setMenuOpen] = useState(false);
  const initial = firstName?.trim().charAt(0).toUpperCase() || "A";

  function renderNavItem(item: (typeof appNavItems)[number], mobile = false) {
    const active =
      pathname === item.href ||
      (item.href === "/matches" && pathname.startsWith("/matches/"));
    const className = cn(
      "inline-flex h-9 items-center rounded-full px-4 text-xs transition-colors",
      mobile && "h-12 w-full justify-start rounded-input px-4 text-base",
      active && "bg-secondary text-foreground",
      !active && item.enabled && "text-foreground hover:bg-secondary/70",
      !item.enabled &&
        (active
          ? "text-foreground"
          : "cursor-not-allowed text-muted-foreground/70"),
    );

    if (!item.enabled) {
      return (
        <span
          key={item.href}
          title={active ? undefined : "Coming soon"}
          aria-disabled="true"
          aria-current={active ? "page" : undefined}
          className={className}
        >
          {item.label}
        </span>
      );
    }

    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        onClick={mobile ? () => setMenuOpen(false) : undefined}
        className={className}
      >
        {item.label}
      </Link>
    );
  }

  return (
    <header className="mx-auto flex h-[92px] w-full max-w-[1600px] items-center justify-between px-5 sm:px-7 min-[1024px]:h-[110px] min-[1024px]:px-10 min-[1440px]:px-20">
      <Logo className="gap-2 [&>span:first-child]:h-8 [&>span:first-child]:w-8 [&>span:first-child]:rounded-lg [&>span:first-child]:text-base [&>span:last-child]:text-lg" />

      <nav
        aria-label="App navigation"
        className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-card/60 p-1.5 min-[1024px]:flex"
      >
        {appNavItems.map((item) => renderNavItem(item))}
      </nav>

      <div className="ml-auto flex items-center gap-3 min-[1024px]:ml-0">
        {unreadMatches > 0 && (
          <Link
            href="/matches"
            aria-label={`${unreadMatches} new matches. View matches`}
            className="hidden h-8 items-center gap-2 rounded-full bg-accent px-3 font-mono text-[10px] tracking-[0.08em] text-rust uppercase transition-colors hover:bg-accent/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring min-[1024px]:inline-flex"
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-primary"
            />
            {unreadMatches} new matches
          </Link>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                aria-label="Open account menu"
                className="grid h-11 w-11 place-items-center rounded-full bg-green font-display text-lg text-mint transition-colors hover:bg-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
            }
          >
            {initial}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="max-w-full truncate font-normal">
                {email || "Signed in"}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => void signOut()}>
                Sign out
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="min-[1024px]:hidden">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              render={
                <button
                  type="button"
                  aria-label="Open navigation menu"
                  className="grid h-11 w-11 place-items-center rounded-full border border-border bg-card text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                />
              }
            >
              <Menu aria-hidden="true" className="h-5 w-5" />
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-[min(88vw,380px)] bg-background p-5"
            >
              <SheetHeader className="p-0">
                <SheetTitle>
                  <Logo
                    onClick={() => setMenuOpen(false)}
                    className="gap-2 [&>span:first-child]:h-8 [&>span:first-child]:w-8 [&>span:first-child]:rounded-lg [&>span:first-child]:text-base [&>span:last-child]:text-lg"
                  />
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Dashboard and account navigation
                </SheetDescription>
              </SheetHeader>
              <nav
                aria-label="Mobile app navigation"
                className="mt-8 flex flex-col gap-2"
              >
                {appNavItems.map((item) => renderNavItem(item, true))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
