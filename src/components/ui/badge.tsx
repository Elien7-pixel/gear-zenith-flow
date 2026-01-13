import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary/15 text-primary",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        destructive: "border-transparent bg-destructive/15 text-destructive",
        outline: "text-foreground border-border",
        // Status variants
        pending: "border-[hsl(45_80%_50%/0.3)] bg-[hsl(45_80%_50%/0.15)] text-[hsl(45_80%_65%)]",
        approved: "border-[hsl(160_60%_45%/0.3)] bg-[hsl(160_60%_45%/0.15)] text-[hsl(160_60%_60%)]",
        declined: "border-[hsl(0_65%_50%/0.3)] bg-[hsl(0_65%_50%/0.15)] text-[hsl(0_65%_65%)]",
        needsDate: "border-[hsl(220_70%_55%/0.3)] bg-[hsl(220_70%_55%/0.15)] text-[hsl(220_70%_70%)]",
        confirmed: "border-[hsl(190_90%_50%/0.3)] bg-[hsl(190_90%_50%/0.15)] text-[hsl(190_90%_65%)]",
        completed: "border-[hsl(240_5%_50%/0.3)] bg-[hsl(240_5%_50%/0.15)] text-[hsl(240_5%_70%)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
