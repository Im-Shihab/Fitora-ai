import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center rounded-sm px-2.5 py-1 text-xs font-bold", {
  variants: { variant: {
    brand: "bg-brand text-brand-foreground",
    accent: "bg-accent text-[#211f1e]",
    outline: "border border-line text-foreground",
    neutral: "bg-line/40 text-foreground",
  } },
  defaultVariants: { variant: "brand" },
});
export function Badge({ className, variant, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
