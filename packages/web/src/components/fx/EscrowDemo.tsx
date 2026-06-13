"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * EscrowDemo v2 — particle engine model of the real protocol.
 *
 * The collateral is a living swarm: ~110 motes (1 per 10 USDC) orbiting the contract
 * nucleus. Paying an installment fires a particle river buyer → seller (installments
 * never touch the vault — true to the contract). Completing the schedule releases the
 * whole swarm back to the buyer. Defaulting splits it live: remaining debt streams to
 * the seller, the surplus streams home. Additive glow + motion trails on canvas.
 */

const N = 4;
const PRINCIPAL = 1000;
const COLLATERAL = 1100;
const CUOTA = PRINCIPAL / N;
const PENALTY_BPS = 1000; // 10% — same default the contract ships with
const USDC_PER_MOTE = 10;

type Phase = "delivery" | "idle" | "paying" | "returning" | "liquidating" | "done" | "defaulted";

// ── engine types ──────────────────────────────────────────────────────────────
type Mote = {
  home: "vault" | "buyer" | "seller";
  a: number;       // orbit angle
  sp: number;      // angular speed
  baseR: number;   // orbit radius (fraction of home radius)
  wob: number;     // radius wobble phase
  size: number;
  lime: boolean;
};

type Stream = {
  sx: number; sy: number;   // source (px)
  tx: number; ty: number;   // target (px)
  cx: number; cy: number;   // bezier control (px)
  t: number;
  dur: number;              // ms
  wobA: number;             // wobble amplitude
  wobF: number;             // wobble frequency
  phase: number;
  size: number;
  arrive: "buyer" | "seller" | null;
};

type Ring = { x: number; y: number; r: number; alpha: number };

type Engine = {
  motes: Mote[];
  streams: Stream[];
  rings: Ring[];
  centers: { buyer: [number, number]; vault: [number, number]; seller: [number, number] };
  radii: { buyer: number; vault: number; seller: number };
  w: number;
  h: number;
  mouse: [number, number];
};

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

function spawnMote(home: Mote["home"], limeChance: number): Mote {
  return {
    home,
    a: rand(0, Math.PI * 2),
    sp: rand(0.00025, 0.0012) * (Math.random() > 0.5 ? 1 : -1),
    baseR: Math.sqrt(Math.random()),       // denser core
    wob: rand(0, Math.PI * 2),
    size: rand(1.2, 3.0),
    lime: Math.random() < limeChance,
  };
}

export function EscrowDemo() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const rafRef = useRef(0);
  const runningRef = useRef(false);
  const reducedRef = useRef(false);
  const timeouts = useRef<ReturnType<typeof setTimeout>[]>([]);

  const [paid, setPaid] = useState(0);
  const [phase, setPhase] = useState<Phase>("delivery");
  const [log, setLog] = useState<string[]>([
    "Aval depositado: 1.100 USDC orbitando el contrato. Esperando entrega del producto.",
  ]);
  const [counts, setCounts] = useState({ vault: COLLATERAL, buyerBack: 0, sellerGot: 0 });
  const [stageW, setStageW] = useState(900);

  const after = useCallback((ms: number, fn: () => void) => {
    timeouts.current.push(setTimeout(fn, ms));
  }, []);
  const pushLog = useCallback((line: string) => setLog((l) => [...l.slice(-3), line]), []);

  // ── engine boot ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    reducedRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const eng: Engine = {
      motes: [],
      streams: [],
      rings: [],
      centers: { buyer: [0, 0], vault: [0, 0], seller: [0, 0] },
      radii: { buyer: 26, vault: 64, seller: 26 },
      w: 0,
      h: 0,
      mouse: [-9999, -9999],
    };
    engineRef.current = eng;

    for (let i = 0; i < COLLATERAL / USDC_PER_MOTE; i++) eng.motes.push(spawnMote("vault", 0.45));
    for (let i = 0; i < 14; i++) eng.motes.push(spawnMote("buyer", 0.1));
    for (let i = 0; i < 14; i++) eng.motes.push(spawnMote("seller", 0.1));

    function resize() {
      const r = wrap!.getBoundingClientRect();
      setStageW(r.width);
      eng.w = r.width;
      eng.h = Math.max(r.width * 0.58, 380);
      canvas!.width = eng.w * dpr;
      canvas!.height = eng.h * dpr;
      canvas!.style.width = `${eng.w}px`;
      canvas!.style.height = `${eng.h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      eng.centers.buyer = [eng.w * 0.14, eng.h * 0.54];
      eng.centers.vault = [eng.w * 0.5, eng.h * 0.5];
      eng.centers.seller = [eng.w * 0.86, eng.h * 0.54];
      eng.radii.vault = Math.min(eng.w, 1100) * 0.14;
      eng.radii.buyer = eng.radii.seller = eng.radii.vault * 0.4;
      // hard clear on resize
      ctx!.fillStyle = "rgb(10,10,10)";
      ctx!.fillRect(0, 0, eng.w, eng.h);
    }

    let last = performance.now();
    function frame(now: number) {
      const dt = Math.min(now - last, 50);
      last = now;

      // motion trails: translucent fill instead of clear
      ctx!.globalCompositeOperation = "source-over";
      ctx!.fillStyle = "rgba(10,10,10,0.26)";
      ctx!.fillRect(0, 0, eng.w, eng.h);

      // faint rail
      ctx!.strokeStyle = "rgba(242,240,234,0.05)";
      ctx!.lineWidth = 1;
      ctx!.setLineDash([2, 7]);
      ctx!.beginPath();
      ctx!.moveTo(eng.centers.buyer[0], eng.centers.buyer[1]);
      ctx!.lineTo(eng.centers.seller[0], eng.centers.seller[1]);
      ctx!.stroke();
      ctx!.setLineDash([]);

      ctx!.globalCompositeOperation = "lighter";

      // swarm motes
      for (const m of eng.motes) {
        m.a += m.sp * dt;
        m.wob += 0.0011 * dt;
        const [cx, cy] = eng.centers[m.home];
        const R = eng.radii[m.home];
        const r = R * (0.25 + m.baseR * 0.75) * (1 + Math.sin(m.wob) * 0.13);
        let x = cx + Math.cos(m.a) * r * 1.25;
        let y = cy + Math.sin(m.a) * r * 0.8;

        // cursor bends the swarm
        const dx = x - eng.mouse[0];
        const dy = y - eng.mouse[1];
        const d2 = dx * dx + dy * dy;
        if (d2 < 120 * 120) {
          const d = Math.sqrt(d2) || 1;
          const f = ((120 - d) / 120) * 18;
          x += (dx / d) * f;
          y += (dy / d) * f;
        }

        drawMote(ctx!, x, y, m.size, m.lime);
      }

      // streams
      for (let i = eng.streams.length - 1; i >= 0; i--) {
        const s = eng.streams[i];
        s.t += dt / s.dur;
        if (s.t >= 1) {
          eng.streams.splice(i, 1);
          if (s.arrive) eng.motes.push(spawnMote(s.arrive, 0.45));
          continue;
        }
        const e = easeInOut(s.t);
        const x0 = (1 - e) * (1 - e) * s.sx + 2 * (1 - e) * e * s.cx + e * e * s.tx;
        const y0 = (1 - e) * (1 - e) * s.sy + 2 * (1 - e) * e * s.cy + e * e * s.ty;
        // perpendicular wobble
        const ang = Math.atan2(s.ty - s.sy, s.tx - s.sx) + Math.PI / 2;
        const wob = Math.sin(s.t * s.wobF + s.phase) * s.wobA * Math.sin(s.t * Math.PI);
        drawMote(ctx!, x0 + Math.cos(ang) * wob, y0 + Math.sin(ang) * wob, s.size, true);
      }

      // shockwave rings
      ctx!.globalCompositeOperation = "source-over";
      for (let i = eng.rings.length - 1; i >= 0; i--) {
        const g = eng.rings[i];
        g.r += dt * 0.09;
        g.alpha -= dt * 0.0011;
        if (g.alpha <= 0) {
          eng.rings.splice(i, 1);
          continue;
        }
        ctx!.strokeStyle = `hsla(76, 92%, 60%, ${g.alpha})`;
        ctx!.lineWidth = 1.5;
        ctx!.beginPath();
        ctx!.ellipse(g.x, g.y, g.r * 1.25, g.r * 0.8, 0, 0, Math.PI * 2);
        ctx!.stroke();
      }

      if (runningRef.current) rafRef.current = requestAnimationFrame(frame);
    }

    function drawMote(c: CanvasRenderingContext2D, x: number, y: number, size: number, lime: boolean) {
      // halo
      c.fillStyle = lime ? "hsla(76, 92%, 60%, 0.10)" : "hsla(40, 14%, 93%, 0.05)";
      c.beginPath();
      c.arc(x, y, size * 3.2, 0, Math.PI * 2);
      c.fill();
      // core
      c.fillStyle = lime ? "hsla(76, 92%, 62%, 0.9)" : "hsla(40, 14%, 93%, 0.5)";
      c.beginPath();
      c.arc(x, y, size, 0, Math.PI * 2);
      c.fill();
    }

    function start() {
      if (runningRef.current) return;
      runningRef.current = true;
      last = performance.now();
      rafRef.current = requestAnimationFrame(frame);
    }
    function stop() {
      runningRef.current = false;
      cancelAnimationFrame(rafRef.current);
    }

    resize();
    if (reducedRef.current) {
      // static frame: no trails buildup, single render
      runningRef.current = false;
      ctx.fillStyle = "rgb(10,10,10)";
      ctx.fillRect(0, 0, eng.w, eng.h);
      frame(performance.now() + 1);
    } else {
      // pause when offscreen
      const io = new IntersectionObserver(
        ([entry]) => (entry.isIntersecting ? start() : stop()),
        { threshold: 0.05 },
      );
      io.observe(wrap);
      const onMouse = (e: MouseEvent) => {
        const r = canvas.getBoundingClientRect();
        eng.mouse = [e.clientX - r.left, e.clientY - r.top];
      };
      const onLeave = () => (eng.mouse = [-9999, -9999]);
      canvas.addEventListener("mousemove", onMouse, { passive: true });
      canvas.addEventListener("mouseleave", onLeave);
      window.addEventListener("resize", resize);
      return () => {
        io.disconnect();
        stop();
        canvas.removeEventListener("mousemove", onMouse);
        canvas.removeEventListener("mouseleave", onLeave);
        window.removeEventListener("resize", resize);
        timeouts.current.forEach(clearTimeout);
      };
    }
    window.addEventListener("resize", resize);
    return () => {
      stop();
      window.removeEventListener("resize", resize);
      timeouts.current.forEach(clearTimeout);
    };
  }, []);

  // ── protocol actions ─────────────────────────────────────────────────────────
  const fire = useCallback(
    (
      from: "buyer" | "vault",
      to: "buyer" | "seller",
      usdc: number,
      opts: { arrive?: boolean; drain?: boolean; arcUp?: boolean } = {},
    ) => {
      const eng = engineRef.current;
      if (!eng) return;
      const [sx, sy] = eng.centers[from];
      const [tx, ty] = eng.centers[to];
      const n = Math.max(6, Math.round(usdc / USDC_PER_MOTE));
      const arcY = opts.arcUp === false ? eng.h * 0.85 : eng.h * 0.12;

      // drain motes from the source swarm (visual conservation)
      if (opts.drain) {
        let toRemove = n;
        for (let i = eng.motes.length - 1; i >= 0 && toRemove > 0; i--) {
          if (eng.motes[i].home === from) {
            eng.motes.splice(i, 1);
            toRemove--;
          }
        }
      }

      for (let i = 0; i < n; i++) {
        eng.streams.push({
          sx: sx + rand(-8, 8),
          sy: sy + rand(-8, 8),
          tx: tx + rand(-10, 10),
          ty: ty + rand(-10, 10),
          cx: (sx + tx) / 2 + rand(-40, 40),
          cy: arcY + rand(-22, 22),
          t: -i * 0.018 * (reducedRef.current ? 0 : 1), // staggered tail
          dur: rand(950, 1350),
          wobA: rand(6, 20),
          wobF: rand(6, 11),
          phase: rand(0, Math.PI * 2),
          size: rand(1.8, 3.4),
          arrive: opts.arrive === false ? null : to,
        });
      }
      eng.rings.push({ x: sx, y: sy, r: 6, alpha: 0.5 });
    },
    [],
  );

  const confirmDelivery = useCallback(() => {
    if (phase !== "delivery") return;
    const eng = engineRef.current;
    if (eng) eng.rings.push({ x: eng.centers.vault[0], y: eng.centers.vault[1], r: 8, alpha: 0.6 });
    pushLog("Producto recibido confirmado. Arranca el cronograma de cuotas.");
    setPhase("idle");
  }, [phase, pushLog]);

  const pay = useCallback(() => {
    if (phase !== "idle" || paid >= N) return;
    setPhase("paying");
    fire("buyer", "seller", CUOTA, { arcUp: true });
    after(1250, () => {
      const next = paid + 1;
      setPaid(next);
      setCounts((c) => ({ ...c, sellerGot: c.sellerGot + CUOTA }));
      pushLog(`Cuota ${next}/${N} pagada → vendedor recibe ${CUOTA} USDC.`);
      const eng = engineRef.current;
      if (eng) eng.rings.push({ x: eng.centers.seller[0], y: eng.centers.seller[1], r: 6, alpha: 0.5 });
      if (next === N) {
        after(450, () => {
          setPhase("returning");
          pushLog("Contrato completo. El aval vuelve entero al comprador.");
          fire("vault", "buyer", COLLATERAL, { drain: true, arcUp: false });
          after(1500, () => {
            setCounts((c) => ({ ...c, vault: 0, buyerBack: COLLATERAL }));
            setPhase("done");
          });
        });
      } else {
        setPhase("idle");
      }
    });
  }, [phase, paid, fire, after, pushLog]);

  const triggerDefault = useCallback(() => {
    if (phase !== "idle" || paid >= N) return;
    const remaining = PRINCIPAL - paid * CUOTA;
    const penalty = (remaining * PENALTY_BPS) / 10000;
    const sellerGets = remaining + penalty;
    const surplus = COLLATERAL - sellerGets;
    setPhase("liquidating");
    pushLog("Default. El contrato parte el aval en dos:");
    fire("vault", "seller", sellerGets, { drain: true, arcUp: true });
    after(380, () => fire("vault", "buyer", surplus, { drain: true, arcUp: false }));
    after(1700, () => {
      setCounts((c) => ({ vault: 0, buyerBack: surplus, sellerGot: c.sellerGot + sellerGets }));
      pushLog(`→ ${remaining} deuda + ${penalty} penalización (10%) al vendedor · ${surplus} de vuelta al comprador.`);
      setPhase("defaulted");
    });
  }, [phase, paid, fire, after, pushLog]);

  const reset = useCallback(() => {
    timeouts.current.forEach(clearTimeout);
    timeouts.current = [];
    const eng = engineRef.current;
    if (eng) {
      eng.motes = eng.motes.filter((m) => m.home !== "vault");
      // trim grown swarms back to base
      const buyers = eng.motes.filter((m) => m.home === "buyer").slice(0, 14);
      const sellers = eng.motes.filter((m) => m.home === "seller").slice(0, 14);
      eng.motes = [...buyers, ...sellers];
      for (let i = 0; i < COLLATERAL / USDC_PER_MOTE; i++) eng.motes.push(spawnMote("vault", 0.45));
      eng.streams = [];
      eng.rings.push({ x: eng.centers.vault[0], y: eng.centers.vault[1], r: 6, alpha: 0.5 });
    }
    setPaid(0);
    setPhase("delivery");
    setCounts({ vault: COLLATERAL, buyerBack: 0, sellerGot: 0 });
    setLog(["Aval depositado: 1.100 USDC orbitando el contrato. Esperando entrega del producto."]);
  }, []);

  const ringPct = paid / N;
  const R = Math.min(stageW, 1100) * 0.14 * 1.18;
  const CIRC = 2 * Math.PI * R;
  const terminal = phase === "done" || phase === "defaulted";

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card/70 backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <span className="font-mono text-xs text-muted-foreground">
          simulación en vivo · InstallmentEscrow.sol
        </span>
        <span className="flex items-center gap-1.5 font-mono text-xs text-primary">
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-blink" />
          {phase === "done"
            ? "COMPLETED"
            : phase === "defaulted"
              ? "SETTLED"
              : phase === "delivery"
                ? "AWAITING DELIVERY"
                : "ACTIVE"}
        </span>
      </div>

      {/* stage */}
      <div ref={wrapRef} className="relative">
        <canvas ref={canvasRef} className="block w-full cursor-crosshair" aria-hidden="true" />

        {/* progress ring + labels overlay */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <circle
            cx="50%" cy="50%" r={R}
            fill="none" stroke="hsl(0 0% 18%)" strokeWidth="2"
          />
          <circle
            cx="50%" cy="50%" r={R}
            fill="none" stroke="hsl(76 92% 60%)" strokeWidth="2" strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - ringPct)}
            style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.2,0.8,0.2,1)", transformOrigin: "center", transform: "rotate(-90deg)" }}
          />
        </svg>

        <Overlay x="14%" label="COMPRADOR" value={counts.buyerBack > 0 ? `+${counts.buyerBack.toLocaleString("de-DE")} aval` : ""} />
        <Overlay x="50%" label="SMART CONTRACT" value={`AVAL ${counts.vault.toLocaleString("de-DE")} USDC`} top />
        <Overlay x="86%" label="VENDEDOR" value={counts.sellerGot > 0 ? `+${counts.sellerGot.toLocaleString("de-DE")} cobrados` : ""} />
      </div>

      {/* console */}
      <div className="min-h-[76px] space-y-0.5 border-t border-border bg-background/70 px-5 py-3 font-mono text-xs text-muted-foreground">
        {log.map((l, i) => (
          <div key={i} className={i === log.length - 1 ? "text-foreground" : ""}>
            <span className="mr-1.5 text-primary">›</span>
            {l}
          </div>
        ))}
      </div>

      {/* controls */}
      <div className="flex flex-wrap gap-2 border-t border-border px-5 py-4">
        {phase === "delivery" ? (
          <button
            onClick={confirmDelivery}
            className="h-10 cursor-pointer rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-all hover:brightness-110 active:scale-[0.98]"
          >
            Marcar producto recibido
          </button>
        ) : !terminal ? (
          <>
            <button
              onClick={pay}
              disabled={phase !== "idle"}
              className="h-10 cursor-pointer rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-40"
            >
              Pagar cuota {Math.min(paid + 1, N)}/{N} · {CUOTA} USDC
            </button>
            <button
              onClick={triggerDefault}
              disabled={phase !== "idle"}
              className="h-10 cursor-pointer rounded-md border border-border px-5 text-sm text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive disabled:opacity-40"
            >
              Dejar de pagar
            </button>
          </>
        ) : (
          <button
            onClick={reset}
            className="h-10 cursor-pointer rounded-md border border-border px-5 text-sm transition-colors hover:bg-muted"
          >
            Reiniciar simulación
          </button>
        )}
        <span className="ml-auto self-center font-mono text-[10px] text-muted-foreground">
          1 partícula = 10 USDC · mismas reglas que el contrato
        </span>
      </div>
    </div>
  );
}

function Overlay({ x, label, value, top }: { x: string; label: string; value: string; top?: boolean }) {
  return (
    <div
      className="pointer-events-none absolute -translate-x-1/2 text-center"
      style={{ left: x, ...(top ? { top: "6%" } : { bottom: "7%" }) }}
    >
      <div className="font-mono text-[11px] tracking-[0.25em] text-foreground/90">{label}</div>
      {value ? (
        <div className="mt-1 font-mono text-[11px] text-primary transition-opacity duration-500">{value}</div>
      ) : null}
    </div>
  );
}
