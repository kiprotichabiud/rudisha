"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";
import { UserButton } from "@clerk/nextjs";

import { AppButton } from "@/components/brand/app-button";
import { Logo } from "@/components/brand/logo";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const links = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Browse found", href: "/browse" },
  { label: "FAQs", href: "/#faq" },
  { label: "Safety", href: "/safety" },
];

export function PublicNav({ isSignedIn }: { isSignedIn: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="relative z-20 mx-auto flex h-[110px] w-full max-w-[1600px] items-center justify-between px-5 sm:px-8 xl:px-20">
      <Logo />
      <nav
        aria-label="Main navigation"
        className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 rounded-full bg-card px-6 py-3 text-sm min-[981px]:flex"
      >
        {links.map((link) => (
          <Link
            key={link.href}
            className="transition-colors hover:text-rust focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
            href={link.href}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="hidden items-center gap-3 min-[981px]:flex">
        {isSignedIn ? (
          <>
            <AppButton asChild size="compact">
              <Link href="/dashboard">Dashboard</Link>
            </AppButton>
            <UserButton />
          </>
        ) : (
          <>
            <AppButton asChild variant="ghost" size="compact">
              <Link href="/sign-in">Sign in</Link>
            </AppButton>
            <AppButton asChild size="compact" arrow>
              <Link href="/sign-up">Get started</Link>
            </AppButton>
          </>
        )}
      </div>
      <div className="min-[981px]:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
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
                <Logo onClick={() => setOpen(false)} />
              </SheetTitle>
              <SheetDescription className="sr-only">
                Public navigation links
              </SheetDescription>
            </SheetHeader>
            <nav
              aria-label="Mobile navigation"
              className="mt-8 flex flex-col gap-2"
            >
              {links.map((link) => (
                <Link
                  onClick={() => setOpen(false)}
                  key={link.href}
                  className="rounded-input px-4 py-3 text-base hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
                  href={link.href}
                >
                  {link.label}
                </Link>
              ))}
              {isSignedIn ? (
                <>
                  <Link
                    onClick={() => setOpen(false)}
                    className="rounded-input px-4 py-3 text-base hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
                    href="/dashboard"
                  >
                    Dashboard
                  </Link>
                  <div className="px-4 py-3">
                    <UserButton />
                  </div>
                </>
              ) : (
                <>
                  <Link
                    onClick={() => setOpen(false)}
                    className="rounded-input px-4 py-3 text-base hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
                    href="/sign-in"
                  >
                    Sign in
                  </Link>
                  <AppButton asChild arrow className="mt-3">
                    <Link onClick={() => setOpen(false)} href="/sign-up">
                      Get started
                    </Link>
                  </AppButton>
                </>
              )}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
