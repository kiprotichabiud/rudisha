import type { ComponentProps } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FieldProps extends Omit<ComponentProps<typeof Input>, "id"> {
  id: string;
  label: string;
  error?: string;
  wrapperClassName?: string;
  labelClassName?: string;
}

export function Field({
  id,
  label,
  error,
  className,
  wrapperClassName,
  labelClassName,
  ...inputProps
}: FieldProps) {
  const errorId = `${id}-error`;

  return (
    <div className={cn("space-y-2", wrapperClassName)}>
      <Label
        htmlFor={id}
        className={cn(
          "font-sans text-sm font-semibold text-foreground",
          labelClassName,
        )}
      >
        {label}
      </Label>
      <Input
        {...inputProps}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          "h-[55px] rounded-input border-border bg-card px-[18px] py-4 text-base shadow-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25",
          className,
        )}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
