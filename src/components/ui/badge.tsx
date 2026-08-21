import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-pill border px-2 py-0.5 text-sm font-medium leading-none transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-neutral-bg text-neutral",
        success: "border-transparent bg-success-bg text-success",
        warning: "border-transparent bg-warning-bg text-warning",
        danger: "border-transparent bg-danger-bg text-danger",
        info: "border-transparent bg-info-bg text-info",
        neutral: "border-transparent bg-neutral-bg text-neutral",
        purple: "border-transparent bg-purple-bg text-purple",
        outline: "border-border-base text-text-sub bg-transparent",
      },
      tone: {
        success: "border-transparent bg-success-bg text-success",
        warning: "border-transparent bg-warning-bg text-warning",
        danger: "border-transparent bg-danger-bg text-danger",
        info: "border-transparent bg-info-bg text-info",
        neutral: "border-transparent bg-neutral-bg text-neutral",
        purple: "border-transparent bg-purple-bg text-purple",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, tone }), className)} {...props} />;
}

export { Badge, badgeVariants };
