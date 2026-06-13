import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "outline";
type Size = "sm" | "md" | "lg";

const variantClass: Record<Variant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:brightness-110 focus-visible:ring-primary shadow-[0_0_0_1px_hsl(var(--primary)/0.4),0_8px_20px_-8px_hsl(var(--primary)/0.5)]",
  secondary: "bg-muted text-foreground hover:bg-muted/80 focus-visible:ring-ring border border-border",
  ghost: "text-foreground hover:bg-muted/60 focus-visible:ring-ring",
  outline: "border border-border bg-transparent text-foreground hover:bg-muted/50 focus-visible:ring-ring",
};

const sizeClass: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

interface Props extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}

export function LinkButton({ variant = "primary", size = "md", className = "", children, href, ...rest }: Props) {
  const cls = [
    "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-all duration-200",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "cursor-pointer select-none",
    variantClass[variant],
    sizeClass[size],
    className,
  ].join(" ");

  // Internal routes use client-side navigation (no full reload → wallet state survives).
  if (href?.startsWith("/")) {
    return (
      <Link href={href} className={cls} {...(rest as any)}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={cls} {...rest}>
      {children}
    </a>
  );
}
