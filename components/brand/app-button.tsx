import { ArrowRight } from "lucide-react";
import {
  cloneElement,
  isValidElement,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "dark" | "ghost";
type ButtonSize = "default" | "compact";

interface AppButtonProps extends Omit<
  ComponentProps<typeof Button>,
  "className" | "size" | "variant" | "children"
> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
  asChild?: boolean;
  arrow?: boolean;
}

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90",
  dark: "bg-foreground text-background hover:bg-foreground/90",
  ghost:
    "border border-foreground/20 bg-transparent text-foreground hover:bg-secondary",
};

export function AppButton({
  variant = "primary",
  size = "default",
  className,
  children,
  asChild = false,
  arrow = false,
  ...props
}: AppButtonProps) {
  const sizeClass =
    size === "default" ? "h-[53px] px-6" : "h-[46px] px-5 text-sm";
  const arrowIcon = arrow ? (
    <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
  ) : null;
  const child = isValidElement(children)
    ? (children as ReactElement<{ children?: ReactNode }>)
    : undefined;
  const renderChild =
    asChild && child
      ? cloneElement(
          child,
          undefined,
          <>
            {child.props.children}
            {arrowIcon}
          </>,
        )
      : undefined;

  return (
    <Button
      {...props}
      render={renderChild}
      nativeButton={!renderChild}
      className={cn(
        "rounded-full font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        sizeClass,
        variants[variant],
        className,
      )}
    >
      {asChild ? undefined : (
        <>
          {children}
          {arrowIcon}
        </>
      )}
    </Button>
  );
}
