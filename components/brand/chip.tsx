import type { ComponentProps } from "react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ChipVariant = "neutral" | "success" | "highlight" | "dark";

const variants: Record<ChipVariant, string> = {
  neutral: "bg-secondary text-foreground",
  success: "bg-mint text-green",
  highlight: "bg-accent text-rust",
  dark: "bg-foreground text-background",
};

interface ChipProps extends Omit<ComponentProps<typeof Badge>, "variant"> {
  variant?: ChipVariant;
}

export function Chip({ variant = "neutral", className, ...props }: ChipProps) {
  return (
    <Badge
      {...props}
      variant="default"
      className={cn(
        "h-[26px] rounded-full px-3 font-mono text-[11px] tracking-[0.08em] uppercase",
        variants[variant],
        className,
      )}
    />
  );
}
