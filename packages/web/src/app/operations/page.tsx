"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePublicClient, useAccount } from "wagmi";
import { CecClient, EscrowState, type EscrowSnapshot } from "@cec/sdk";
import { stateLabelEs } from "@/lib/labels";
import { factoryAddress } from "@/lib/wagmi";
import { MOCK_MODE, MOCK_OPERATIONS } from "@/lib/mock";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { LinkButton } from "@/components/ui/LinkButton";
import { Plus, ArrowRight } from "@/components/Icons";
import { fmtUSDC, progressPct, relativeTime, shortAddr } from "@/lib/format";

type Filter = "mine" | "compras" | "ventas" | "todas";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "mine", label: "Mis operaciones" },
  { id: "compras", label: "Mis compras" },
  { id: "ventas", label: "Mis ventas" },
  { id: "todas", label: "Todas" },
];

export default function OperationsPage() {
  const publicClient = usePublicClient();
  const { address: connected } = useAccount();
  const [filter, setFilter] = useState<Filter>("todas");

  // Default to "mine" once a wallet connects (only on the first connect).
  useEffect(() => {
    if (connected) setFilter((f) => (f === "todas" ? "mine" : f));
    else setFilter("todas");
  }, [connected]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["operations", factoryAddress, publicClient?.chain.id, MOCK_MODE],
    queryFn: async (): Promise<EscrowSnapshot[]> => {
      if (MOCK_MODE) return MOCK_OPERATIONS;
      if (!publicClient) return [];
      const cec = new CecClient({ publicClient: publicClient as any, factory: factoryAddress });
      const addrs = await cec.listEscrows();
      return Promise.all(addrs.map((a) => cec.snapshot(a)));
    },
  });

  const all = data ?? [];
  const me = connected?.toLowerCase();
  const operations = all.filter((o) => {
    if (filter === "todas" || !me) return true;
    const isBuyer = o.terms.buyer.toLowerCase() === me;
    const isSeller = o.terms.seller.toLowerCase() === me;
    if (filter === "compras") return isBuyer;
    if (filter === "ventas") return isSeller;
    return isBuyer || isSeller; // mine
  });

  const stats = {
    active: operations.filter((o) => o.state === EscrowState.Active).length,
    completed: operations.filter((o) => o.state === EscrowState.Completed).length,
    totalPrincipal: operations.reduce((s, o) => s + o.terms.principal, 0n),
  };

  const emptyCopy: Record<Filter, string> = {
    mine: "Todavía no tenés operaciones con esta wallet.",
    compras: "Todavía no compraste nada. Tu cripto te avala cuando quieras.",
    ventas: "Todavía no vendiste nada. Creá tu primera oferta.",
    todas: "No hay operaciones en el protocolo aún.",
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Operaciones</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {filter === "todas"
              ? "Todas las operaciones del protocolo."
              : "Tus operaciones con la wallet conectada."}{" "}
            {MOCK_MODE && <Badge tone="warning">Mock data</Badge>}
          </p>
        </div>
        <LinkButton href="/create"><Plus className="h-4 w-4" /> Nueva operación</LinkButton>
      </header>

      {/* filter chips */}
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => {
          const disabled = f.id !== "todas" && !connected;
          return (
            <button
              key={f.id}
              disabled={disabled}
              onClick={() => setFilter(f.id)}
              title={disabled ? "Conectá una wallet" : undefined}
              className={[
                "h-9 rounded-full border px-4 text-sm transition-colors",
                disabled
                  ? "cursor-not-allowed border-border/50 text-muted-foreground/40"
                  : filter === f.id
                    ? "cursor-pointer border-primary bg-primary/10 text-primary"
                    : "cursor-pointer border-border text-muted-foreground hover:border-primary/40",
              ].join(" ")}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Totales" value={operations.length.toString()} />
        <Stat label="Activas" value={stats.active.toString()} tone="primary" />
        <Stat label="Completadas" value={stats.completed.toString()} tone="success" />
        <Stat label="Volumen (USDC)" value={fmtUSDC(stats.totalPrincipal)} mono />
      </section>

      {isLoading && <Card className="p-6 text-sm text-muted-foreground">Cargando…</Card>}
      {error && (
        <Card className="p-6 text-sm text-destructive">{(error as Error).message}</Card>
      )}

      {!isLoading && operations.length === 0 && (
        <Card className="p-12 text-center space-y-3">
          <p className="text-muted-foreground">{emptyCopy[filter]}</p>
          <LinkButton href="/create" variant="outline" size="sm">
            <Plus className="h-4 w-4" /> Crear operación
          </LinkButton>
        </Card>
      )}

      <div className="space-y-3">
        {operations.map((op) => (
          <OperationRow key={op.address} op={op} me={me} />
        ))}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "neutral",
  mono,
}: {
  label: string;
  value: string;
  tone?: "neutral" | "primary" | "success";
  mono?: boolean;
}) {
  return (
    <Card className="p-5">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div
        className={[
          "mt-2 text-2xl font-semibold",
          mono ? "font-mono tabular-nums" : "",
          tone === "primary" ? "text-primary" : "",
          tone === "success" ? "text-success" : "",
        ].join(" ")}
      >
        {value}
      </div>
    </Card>
  );
}

function OperationRow({ op, me }: { op: EscrowSnapshot; me?: string }) {
  const myRole =
    me && op.terms.buyer.toLowerCase() === me
      ? "Comprás"
      : me && op.terms.seller.toLowerCase() === me
        ? "Vendés"
        : null;
  const tone =
    op.state === EscrowState.Active
      ? "primary"
      : op.state === EscrowState.Completed
        ? "success"
        : op.state === EscrowState.Defaulted || op.state === EscrowState.Disputed
          ? "destructive"
          : op.state === EscrowState.Cancelled || op.state === EscrowState.Settled
            ? "neutral"
            : "warning";
  const pct = progressPct(op.installmentsPaid, op.terms.numInstallments);

  return (
    <Link
      href={`/operations/${op.address}`}
      className="block rounded-lg border border-border bg-card/60 p-5 transition-all hover:border-primary/40 hover:bg-card/80 group"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Badge tone={tone as any} dot={op.state === EscrowState.Active}>
            {stateLabelEs[op.state]}
          </Badge>
          {myRole && <Badge tone="primary">{myRole}</Badge>}
          <code className="font-mono text-xs text-muted-foreground">{shortAddr(op.address)}</code>
        </div>
        <div className="font-mono text-sm tabular-nums">
          <span className="text-foreground">{fmtUSDC(op.terms.principal)}</span>
          <span className="text-muted-foreground"> USDC</span>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3 text-xs">
        <Field label="Comprador" value={shortAddr(op.terms.buyer)} mono />
        <Field label="Vendedor" value={shortAddr(op.terms.seller)} mono />
        <Field
          label="Vence"
          value={op.state === EscrowState.Active ? relativeTime(op.nextInstallmentDue) : "—"}
        />
      </div>

      <div className="mt-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">
            Progreso · {op.installmentsPaid}/{op.terms.numInstallments} cuotas
          </span>
          <span className="font-mono text-muted-foreground">{pct}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end text-xs text-muted-foreground group-hover:text-primary transition-colors">
        Ver detalle <ArrowRight className="ml-1 h-3.5 w-3.5" />
      </div>
    </Link>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={["mt-0.5", mono ? "font-mono tabular-nums" : ""].join(" ")}>{value}</div>
    </div>
  );
}
