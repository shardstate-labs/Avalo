"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "@/components/Icons";

/**
 * Celebration modal for a freshly created operation: blurred backdrop, pop-in card,
 * and a one-shot lime particle burst. The moment deserves fireworks.
 */
export function SuccessModal({
  open,
  onClose,
  escrow,
  txHash,
  itemTitle,
  role,
}: {
  open: boolean;
  onClose: () => void;
  escrow: string;
  txHash: string;
  itemTitle: string;
  role: "buyer" | "seller";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState(false);

  // particle burst
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    type P = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; lime: boolean };
    const parts: P[] = [];
    const cx = w / 2;
    const cy = h / 2 - 60;
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 7;
      parts.push({
        x: cx, y: cy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 3,
        life: 0,
        max: 700 + Math.random() * 900,
        size: 1.5 + Math.random() * 2.5,
        lime: Math.random() < 0.6,
      });
    }

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 40);
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      let alive = false;
      for (const p of parts) {
        p.life += dt;
        if (p.life >= p.max) continue;
        alive = true;
        p.vy += 0.012 * dt; // gravity
        p.x += p.vx * (dt / 16);
        p.y += p.vy * (dt / 16);
        const t = 1 - p.life / p.max;
        ctx.fillStyle = p.lime ? `hsla(76, 92%, 60%, ${t})` : `hsla(40, 14%, 93%, ${t * 0.7})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * t + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (alive) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open]);

  if (!open) return null;

  const opUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/operations/${escrow}`;
  const waText = encodeURIComponent(
    `Te paso el contrato de "${itemTitle || "nuestra operación"}" en Avalo — revisalo y firmalo acá: ${opUrl}`,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Operación creada"
    >
      {/* backdrop */}
      <div className="absolute inset-0 bg-background/70 backdrop-blur-md" onClick={onClose} />
      {/* fireworks */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />

      {/* card */}
      <div className="relative w-full max-w-md rounded-xl border border-primary/40 bg-card p-8 text-center shadow-[0_0_60px_-12px_hsl(var(--primary)/0.4)] animate-rise-in">
        <button
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-4 top-4 cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
        >
          ✕
        </button>

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary animate-pulse-ring">
          <Check className="h-7 w-7" />
        </div>

        <h2 className="mt-5 text-2xl font-semibold tracking-tight">¡Operación creada!</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {itemTitle ? <><strong className="text-foreground">{itemTitle}</strong> ya vive en la blockchain. </> : "El contrato ya vive en la blockchain. "}
          {role === "seller"
            ? "Mandale el link al comprador: revisa los términos y firma depositando el aval."
            : "Mandale el link al vendedor: revisa los términos y firma. Después depositás el aval."}
        </p>

        <div className="mt-6 flex flex-col gap-2">
          <div className="flex gap-2">
            <button
              onClick={() => {
                navigator.clipboard.writeText(opUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="h-11 flex-1 cursor-pointer rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-all hover:brightness-110 active:scale-[0.98]"
            >
              {copied ? "Copiado ✓" : "Copiar link"}
            </button>
            <a
              href={`https://wa.me/?text=${waText}`}
              target="_blank"
              rel="noreferrer"
              aria-label="Compartir por WhatsApp"
              title="Compartir por WhatsApp"
              className="flex h-11 w-11 items-center justify-center rounded-md border border-border transition-colors hover:border-primary/50 hover:bg-muted/40"
            >
              <WhatsAppIcon className="h-5 w-5 text-primary" />
            </a>
          </div>
          <a
            href={opUrl}
            className="h-11 rounded-md border border-border text-sm leading-[2.75rem] transition-colors hover:bg-muted/40"
          >
            Ver operación
          </a>
        </div>

        <a
          href={`https://sepolia.basescan.org/tx/${txHash}`}
          target="_blank"
          rel="noreferrer"
          className="link-kinetic mt-4 inline-block font-mono text-xs text-muted-foreground hover:text-foreground"
        >
          Ver transacción en Basescan ↗
        </a>
      </div>
    </div>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm0 18.03c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.26 8.26 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.24 8.24zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.16-.48-.29z" />
    </svg>
  );
}
