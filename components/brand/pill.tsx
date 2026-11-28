import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

export function Pill({
  className,
  children,
  ...props
}: ComponentProps<"span">) {
  return (
    <span
      {...props}
      className={cn(
        "inline-flex h-[30px] items-center gap-2 rounded-full bg-accent px-3 font-mono text-[11px] tracking-[0.08em] text-rust uppercase",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-primary"
      />
      {children}
    </span>
  );
}
