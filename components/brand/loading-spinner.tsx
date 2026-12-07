import type { ComponentProps } from "react";

import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

interface LoadingSpinnerProps extends Omit<
  ComponentProps<typeof Spinner>,
  "aria-label"
> {
  label?: string;
  decorative?: boolean;
}

export function LoadingSpinner({
  label = "Loading",
  decorative = false,
  className,
  ...props
}: LoadingSpinnerProps) {
  return (
    <Spinner
      aria-hidden={decorative}
      aria-label={decorative ? undefined : label}
      role={decorative ? "presentation" : "status"}
      className={cn(
        "size-8 text-primary motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}
