import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import {
  Bricolage_Grotesque,
  DM_Mono,
  DM_Sans,
  Tourney,
} from "next/font/google";
import type { CSSProperties, ReactNode } from "react";
import "./globals.css";

const displayFont = Bricolage_Grotesque({
  variable: "--font-rudisha-display",
  subsets: ["latin"],
  weight: "700",
});

const sansFont = DM_Sans({
  variable: "--font-rudisha-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const monoFont = DM_Mono({
  variable: "--font-rudisha-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const taglineFont = Tourney({
  variable: "--font-rudisha-tourney",
  subsets: ["latin"],
  weight: "700",
});

const fontVariables = {
  "--font-display": "var(--font-rudisha-display)",
  "--font-sans": "var(--font-rudisha-sans)",
  "--font-mono": "var(--font-rudisha-mono)",
} as CSSProperties;

export const metadata: Metadata = {
  title: "Rudisha | Lost it. Found it. Handed back.",
  description:
    "A Nairobi lost-and-found app that helps lost items find their way home.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${displayFont.variable} ${sansFont.variable} ${monoFont.variable} ${taglineFont.variable} h-full`}
      style={fontVariables}
    >
      <body className="flex min-h-full flex-col font-sans antialiased">
        <ClerkProvider>{children}</ClerkProvider>
      </body>
    </html>
  );
}
