import type { ReactNode } from "react";

type Tone = "neutral" | "primary" | "success" | "warning" | "destructive" | "accent";

const toneClass: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground border-border",
  primary: "bg-primary/10 text-primary border-primary/30",
  success: "bg-success/10 text-success border-success/30",
  // explicit amber — the v2 "secondary" token is a dark gray, useless for badges
  warning: "bg-[hsl(42_95%_55%/0.12)] text-[hsl(42_95%_60%)] border-[hsl(42_95%_55%/0.35)]",
  destructive: "bg-destructive/10 text-destructive border-destructive/30",
  accent: "bg-accent/10 text-accent border-accent/30",
};

export function Badge({ tone = "neutral", children, dot }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        toneClass[tone],
      ].join(" ")}
    >
      {dot && (
        <span
          className={[
            "h-1.5 w-1.5 rounded-full",
            tone === "success" ? "bg-success animate-pulse-ring" : "",
            tone === "primary" ? "bg-primary animate-blink" : "",
            tone === "warning" ? "bg-[hsl(42_95%_60%)] animate-blink" : "",
            tone === "destructive" ? "bg-destructive" : "",
            tone === "accent" ? "bg-accent" : "",
            tone === "neutral" ? "bg-muted-foreground" : "",
          ].join(" ")}
        />
      )}
      {children}
    </span>
  );
}
