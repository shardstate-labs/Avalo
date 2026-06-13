/**
 * fireConfetti — one-shot lime particle burst over the whole viewport.
 * Mounts its own canvas, plays ~1.5s, removes itself. No React required.
 */
export function fireConfetti() {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:fixed;inset:0;z-index:60;pointer-events:none;";
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return void canvas.remove();

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  type P = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; lime: boolean };
  const parts: P[] = [];
  const cx = w / 2;
  const cy = h * 0.35;
  for (let i = 0; i < 80; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 2.5 + Math.random() * 7;
    parts.push({
      x: cx, y: cy,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 3.5,
      life: 0,
      max: 700 + Math.random() * 800,
      size: 1.5 + Math.random() * 2.5,
      lime: Math.random() < 0.65,
    });
  }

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
      p.vy += 0.012 * dt;
      p.x += p.vx * (dt / 16);
      p.y += p.vy * (dt / 16);
      const t = 1 - p.life / p.max;
      ctx.fillStyle = p.lime ? `hsla(76, 92%, 60%, ${t})` : `hsla(40, 14%, 93%, ${t * 0.7})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * t + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (alive) requestAnimationFrame(tick);
    else canvas.remove();
  };
  requestAnimationFrame(tick);
}
