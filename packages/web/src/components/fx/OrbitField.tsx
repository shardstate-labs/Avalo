"use client";

import { useEffect, useRef } from "react";

/**
 * OrbitField — generative canvas background. Particles ride slow elliptical orbits
 * (collateral held in custody); near neighbours link with ephemeral threads; the
 * cursor bends the field slightly. Static dots under prefers-reduced-motion.
 */
export function OrbitField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let w = 0;
    let h = 0;
    let raf = 0;
    const mouse = { x: -9999, y: -9999 };

    type P = {
      cx: number; cy: number;        // orbit centre (fraction of viewport)
      rx: number; ry: number;        // orbit radii
      a: number;                     // angle
      va: number;                    // angular velocity
      r: number;                     // dot radius
      lime: boolean;
      x: number; y: number;
    };

    const N = 90;
    const particles: P[] = [];
    const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas!.width = w * dpr;
      canvas!.height = h * dpr;
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function seed() {
      particles.length = 0;
      // Three loose orbital systems: hero-right, mid-left, lower-right
      const systems = [
        { cx: 0.78, cy: 0.30, scale: 1.0 },
        { cx: 0.12, cy: 0.65, scale: 0.7 },
        { cx: 0.65, cy: 0.95, scale: 0.85 },
      ];
      for (let i = 0; i < N; i++) {
        const s = systems[i % systems.length];
        const band = rand(60, 320) * s.scale;
        particles.push({
          cx: s.cx, cy: s.cy,
          rx: band * rand(0.85, 1.2),
          ry: band * rand(0.45, 0.8),
          a: rand(0, Math.PI * 2),
          va: rand(0.0006, 0.0022) * (Math.random() > 0.5 ? 1 : -1),
          r: rand(0.8, 2.1),
          lime: Math.random() < 0.16,
          x: 0, y: 0,
        });
      }
    }

    function step(dt: number) {
      ctx!.clearRect(0, 0, w, h);

      for (const p of particles) {
        if (!reduced) p.a += p.va * dt;
        let x = p.cx * w + Math.cos(p.a) * p.rx;
        let y = p.cy * h + Math.sin(p.a) * p.ry;

        // Cursor bends the field — subtle repulsion
        const dx = x - mouse.x;
        const dy = y - mouse.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 180 * 180) {
          const d = Math.sqrt(d2) || 1;
          const f = ((180 - d) / 180) * 26;
          x += (dx / d) * f;
          y += (dy / d) * f;
        }
        p.x = x;
        p.y = y;
      }

      // Ephemeral threads between close particles
      ctx!.lineWidth = 1;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 110 * 110) {
            const t = 1 - Math.sqrt(d2) / 110;
            ctx!.strokeStyle = `hsla(40, 14%, 93%, ${t * 0.07})`;
            ctx!.beginPath();
            ctx!.moveTo(a.x, a.y);
            ctx!.lineTo(b.x, b.y);
            ctx!.stroke();
          }
        }
      }

      for (const p of particles) {
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx!.fillStyle = p.lime
          ? "hsla(76, 92%, 60%, 0.85)"
          : "hsla(40, 14%, 93%, 0.28)";
        ctx!.fill();
      }
    }

    let last = performance.now();
    function loop(now: number) {
      const dt = Math.min(now - last, 50);
      last = now;
      step(dt);
      if (!reduced) raf = requestAnimationFrame(loop);
    }

    function onMouse(e: MouseEvent) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    }
    function onLeave() {
      mouse.x = -9999;
      mouse.y = -9999;
    }
    function onResize() {
      resize();
      seed();
      if (reduced) step(0);
    }

    resize();
    seed();
    if (reduced) {
      step(0); // static composition
    } else {
      raf = requestAnimationFrame(loop);
      window.addEventListener("mousemove", onMouse, { passive: true });
      window.addEventListener("mouseout", onLeave);
    }
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMouse);
      window.removeEventListener("mouseout", onLeave);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10"
    />
  );
}
