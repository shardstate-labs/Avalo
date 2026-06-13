"use client";

import { useEffect, useState } from "react";

/**
 * Live prices for the mainstream collateral roadmap (BTC, ETH, SOL, BNB) with 7-day
 * sparklines. CoinGecko public API, refreshed every 60s, graceful failure offline.
 */

type Coin = {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  price_change_percentage_24h: number;
  sparkline_in_7d: { price: number[] };
};

const IDS = "bitcoin,ethereum,solana,binancecoin";
const URL = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${IDS}&sparkline=true&price_change_percentage=24h`;

export function CollateralTicker() {
  const [coins, setCoins] = useState<Coin[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch(URL);
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as Coin[];
        if (alive) {
          // keep input order
          const order = IDS.split(",");
          data.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
          setCoins(data);
          setError(false);
        }
      } catch {
        if (alive) setError(true);
      }
    }
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  if (error && !coins) {
    return (
      <p className="font-mono text-xs text-muted-foreground">
        Precios en vivo no disponibles ahora — CoinGecko inaccesible.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
      {(coins ?? Array.from({ length: 4 })).map((c: Coin | undefined, i) => (
        <TickerCard key={c?.id ?? i} coin={c} />
      ))}
    </div>
  );
}

function TickerCard({ coin }: { coin?: Coin }) {
  if (!coin) {
    return (
      <div className="h-[124px] animate-pulse bg-background/80 p-5">
        <div className="h-3 w-16 rounded bg-muted" />
        <div className="mt-3 h-6 w-24 rounded bg-muted" />
      </div>
    );
  }
  const up = coin.price_change_percentage_24h >= 0;
  const prices = coin.sparkline_in_7d?.price ?? [];

  return (
    <div className="group bg-background/80 p-5 transition-colors hover:bg-card">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          {coin.symbol}
        </span>
        <span className={`font-mono text-[11px] tabular-nums ${up ? "text-primary" : "text-destructive"}`}>
          {up ? "+" : ""}
          {coin.price_change_percentage_24h?.toFixed(2)}%
        </span>
      </div>
      <div className="mt-1.5 font-mono text-xl font-medium tabular-nums">
        ${coin.current_price.toLocaleString("en-US", { maximumFractionDigits: coin.current_price < 10 ? 3 : 0 })}
      </div>
      <Sparkline prices={prices} up={up} />
    </div>
  );
}

function Sparkline({ prices, up }: { prices: number[]; up: boolean }) {
  if (prices.length < 2) return <div className="mt-3 h-9" />;
  const W = 200;
  const H = 36;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || 1;
  const step = W / (prices.length - 1);
  const d = prices
    .map((p, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(1)},${(H - ((p - min) / span) * H).toFixed(1)}`)
    .join(" ");
  const color = up ? "hsl(76 92% 60%)" : "hsl(0 84% 64%)";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-9 w-full" preserveAspectRatio="none" aria-hidden="true">
      <path d={`${d} L${W},${H} L0,${H} Z`} fill={color} opacity="0.07" />
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
