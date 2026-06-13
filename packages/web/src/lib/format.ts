import { formatUnits } from "viem";

export function fmtUSDC(amount: bigint): string {
  const n = Number(formatUnits(amount, 6));
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function shortAddr(a: string): string {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

export function relativeTime(ts: bigint): string {
  if (ts === 0n) return "—";
  const now = Math.floor(Date.now() / 1000);
  const diff = Number(ts) - now;
  const abs = Math.abs(diff);
  const sign = diff >= 0 ? "in" : "ago";
  if (abs < 60) return `${sign === "in" ? "in " : ""}${abs}s${sign === "ago" ? " ago" : ""}`;
  if (abs < 3600) return `${sign === "in" ? "in " : ""}${Math.round(abs / 60)}m${sign === "ago" ? " ago" : ""}`;
  if (abs < 86400) return `${sign === "in" ? "in " : ""}${Math.round(abs / 3600)}h${sign === "ago" ? " ago" : ""}`;
  return `${sign === "in" ? "in " : ""}${Math.round(abs / 86400)}d${sign === "ago" ? " ago" : ""}`;
}

export function progressPct(paid: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((paid / total) * 100);
}
