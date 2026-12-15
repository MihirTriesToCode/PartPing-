import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-[2px] border border-black px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-widest",
  {
    variants: {
      variant: {
        default: "bg-black text-white",
        outline: "bg-white text-black",
        muted: "bg-neutral-100 text-neutral-700",
        /* Safety orange signal badge for urgency & live status only */
        status: "border-black bg-[#FF5B00] text-white",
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

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
