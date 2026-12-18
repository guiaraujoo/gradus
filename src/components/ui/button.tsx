import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acid",
  {
    variants: {
      variant: {
        primary: "bg-acid text-ink hover:bg-acid-dark",
        secondary: "bg-ink-soft text-paper ring-1 ring-ink-line hover:bg-ink-line",
        ghost: "text-paper hover:bg-ink-soft",
        ink: "bg-ink text-acid hover:bg-ink-soft focus-visible:outline-ink",
        danger: "bg-danger text-ink hover:opacity-90",
      },
      size: {
        md: "h-12 px-5 text-base",
        sm: "h-9 px-3 text-sm",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };
