import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  inverse = false,
  className,
  onClick,
}: {
  inverse?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label="Rudisha home"
      className={cn("inline-flex items-center gap-3", className)}
    >
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary font-display text-xl font-bold text-primary-foreground">
        R
      </span>
      <span
        className={cn(
          "font-display text-2xl font-bold tracking-[-0.04em]",
          inverse ? "text-background" : "text-foreground",
        )}
      >
        Rudisha
      </span>
    </Link>
  );
}
