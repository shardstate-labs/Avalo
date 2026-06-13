import { forwardRef, type ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "outline" | "destructive";
type Size = "sm" | "md" | "lg";

const variantClass: Record<Variant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:brightness-110 focus-visible:ring-primary shadow-[0_0_0_1px_hsl(var(--primary)/0.4),0_8px_20px_-8px_hsl(var(--primary)/0.5)]",
  secondary:
    "bg-muted text-foreground hover:bg-muted/80 focus-visible:ring-ring border border-border",
  ghost: "text-foreground hover:bg-muted/60 focus-visible:ring-ring",
  outline:
    "border border-border bg-transparent text-foreground hover:bg-muted/50 focus-visible:ring-ring",
  destructive:
    "bg-destructive text-destructive-foreground hover:brightness-110 focus-visible:ring-destructive",
};

const sizeClass: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "primary", size = "md", loading, className = "", children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={[
        "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-all duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:opacity-50 disabled:pointer-events-none",
        "cursor-pointer select-none",
        variantClass[variant],
        sizeClass[size],
        className,
      ].join(" ")}
      {...rest}
    >
      {loading && (
        <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" strokeWidth="3" stroke="currentColor" fill="none" opacity="0.25" />
          <path d="M21 12a9 9 0 0 0-9-9" strokeWidth="3" stroke="currentColor" fill="none" />
        </svg>
      )}
      {children}
    </button>
  );
});
