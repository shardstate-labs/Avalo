export function Logo({ className = "h-7 w-auto" }: { className?: string }) {
  return (
    <div className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        {/* "A" as a shield apex — single stroke, no gradients. Lime keystone at the peak. */}
        <path
          d="M16 4 L28 26 L22.5 26 L16 14 L9.5 26 L4 26 Z"
          fill="none"
          stroke="hsl(var(--foreground))"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M11.5 21.5 L20.5 21.5" stroke="hsl(var(--foreground))" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="16" cy="5.5" r="2.6" fill="hsl(var(--primary))" />
      </svg>
      <span className="text-base font-semibold tracking-tight">Avalo</span>
    </div>
  );
}
