"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePublicClient, useWalletClient, useAccount } from "wagmi";
import { keccak256, stringToBytes } from "viem";
import { CecClient, EscrowState, type EscrowSnapshot } from "@cec/sdk";
import { stateLabelEs } from "@/lib/labels";
import { getMockOperation, MOCK_MODE } from "@/lib/mock";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Wallet, Lock, Coins, Clock, Check, AlertTriangle, ArrowRight } from "@/components/Icons";
import { fmtUSDC, progressPct, relativeTime, shortAddr } from "@/lib/format";
import { factoryAddress, fallbackWalletClient } from "@/lib/wagmi";
import { fireConfetti } from "@/lib/confetti";

export default function OperationDetail({ params }: { params: { address: `0x${string}` } }) {
  const { address } = params;
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  const { address: connected } = useAccount();

  const [busy, setBusy] = useState(false);
  const [actErr, setActErr] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["op", address, publicClient?.chain.id, MOCK_MODE],
    queryFn: async (): Promise<EscrowSnapshot | null> => {
      if (MOCK_MODE) return getMockOperation(address);
      if (!publicClient) return null;
      const cec = new CecClient({ publicClient: publicClient as any, factory: factoryAddress });
      return cec.snapshot(address);
    },
  });

  if (isLoading) {
    return <Card className="p-12 text-center text-muted-foreground">Cargando…</Card>;
  }
  if (!data) {
    return <Card className="p-12 text-center text-muted-foreground">Operación no encontrada.</Card>;
  }

  const op = data;
  const signer = walletClient ?? (connected ? fallbackWalletClient(connected) : null);
  const cec =
    signer && publicClient
      ? new CecClient({
          publicClient: publicClient as any,
          walletClient: signer as any,
          factory: factoryAddress,
        })
      : null;

  const isBuyer = connected?.toLowerCase() === op.terms.buyer.toLowerCase();
  const isSeller = connected?.toLowerCase() === op.terms.seller.toLowerCase();
  const isArbiter = connected?.toLowerCase() === op.terms.arbiter.toLowerCase();

  /** Runs an on-chain action with busy state, waits for confirmation, surfaces errors inline. */
  const run = async (fn: () => Promise<`0x${string}` | void>, opts: { celebrate?: boolean } = {}) => {
    setBusy(true);
    setActErr(null);
    try {
      const hash = await fn();
      if (hash && publicClient) await publicClient.waitForTransactionReceipt({ hash });
      await refetch();
      if (opts.celebrate !== false) fireConfetti();
    } catch (e: any) {
      setActErr(e?.shortMessage ?? e?.message?.slice(0, 200) ?? "La transacción falló.");
    } finally {
      setBusy(false);
    }
  };

  /** USDC needs an allowance before the contract can pull funds — approve if short. */
  const ensureAllowance = async (amount: bigint) => {
    if (!cec || !connected || !publicClient) throw new Error("Conectá la wallet.");
    const current = await cec.allowance(op.terms.token, connected, op.address);
    if (current >= amount) return;
    const hash = await cec.approveToken(op.terms.token, op.address, amount);
    await publicClient.waitForTransactionReceipt({ hash });
    // Public RPCs are load-balanced: the receipt can land on one node while another still
    // serves stale state. Poll until the new allowance is actually visible.
    for (let i = 0; i < 20; i++) {
      const a = await cec.allowance(op.terms.token, connected, op.address);
      if (a >= amount) return;
      await new Promise((r) => setTimeout(r, 1000));
    }
    throw new Error("El permiso del USDC tarda en propagarse — esperá unos segundos y reintentá.");
  };

  const nextGross =
    op.installmentsPaid + 1 === op.terms.numInstallments
      ? op.terms.principal - op.totalPaidGross
      : op.terms.installmentAmount;
  const pct = progressPct(op.installmentsPaid, op.terms.numInstallments);
  const nowSec = BigInt(Math.floor(Date.now() / 1000));
  const deliveryExpired = op.state === EscrowState.AwaitingDelivery && op.deliveryDeadline > 0n && nowSec > op.deliveryDeadline;

  // Overdue = next installment past due + grace. Default becomes executable; the buyer
  // should be paying, not triggering their own liquidation — so the button hides for them.
  const overdue =
    op.state === EscrowState.Active &&
    op.nextInstallmentDue > 0n &&
    nowSec > op.nextInstallmentDue + BigInt(op.terms.gracePeriod);
  const inGrace =
    op.state === EscrowState.Active &&
    op.nextInstallmentDue > 0n &&
    nowSec > op.nextInstallmentDue &&
    !overdue;
  const stateTone: any =
    op.state === EscrowState.Active
      ? "primary"
      : op.state === EscrowState.Completed
        ? "success"
        : op.state === EscrowState.Defaulted || op.state === EscrowState.Disputed
          ? "destructive"
          : op.state === EscrowState.Cancelled || op.state === EscrowState.Settled
            ? "neutral"
            : "warning";

  const stateHint: Record<EscrowState, string> = {
    [EscrowState.Pending]: op.sellerAccepted
      ? "El vendedor ya firmó. Falta que el comprador deposite el aval."
      : "Esperando la firma del vendedor para poder activar la operación.",
    [EscrowState.AwaitingDelivery]: deliveryExpired
      ? "El plazo de entrega venció sin confirmación. Cualquiera puede cancelar y devolver el aval al comprador."
      : `El aval está bloqueado. El vendedor debe entregar y el comprador confirmar antes del vencimiento (${relativeTime(op.deliveryDeadline)}). Las cuotas NO corren todavía.`,
    [EscrowState.Active]: "Producto confirmado. El cronograma de cuotas está corriendo.",
    [EscrowState.Completed]: "Todas las cuotas pagadas. El aval volvió al comprador. Operación cerrada.",
    [EscrowState.Defaulted]: "Cuota vencida sin pago. Ejecutá settle para liquidar el aval.",
    [EscrowState.Cancelled]: "Operación cancelada. Si había aval, volvió al comprador.",
    [EscrowState.Settled]: "Liquidada: el vendedor cobró del aval y el comprador recuperó el excedente.",
    [EscrowState.Disputed]: "El vendedor presentó prueba de entrega. El árbitro debe resolver.",
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={stateTone} dot={op.state === EscrowState.Active}>
            {stateLabelEs[op.state]}
          </Badge>
          <code className="font-mono text-xs text-muted-foreground">{op.address}</code>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Precio</div>
            <div className="mt-1 font-mono text-4xl font-semibold tabular-nums">
              {fmtUSDC(op.terms.principal)} <span className="text-base text-muted-foreground">USDC</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Aval</div>
            <div className="mt-1 font-mono text-2xl tabular-nums text-primary">
              {fmtUSDC(op.terms.collateralAmount)} <span className="text-xs text-muted-foreground">USDC</span>
            </div>
          </div>
        </div>
      </header>

      {/* Progress */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <CardTitle>Cuotas</CardTitle>
          <span className="font-mono text-sm tabular-nums text-muted-foreground">
            {op.installmentsPaid} / {op.terms.numInstallments}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-700"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Per-installment schedule with due dates and countdown */}
        {op.scheduleStart > 0n && op.state !== EscrowState.Cancelled && (
          <div className="space-y-1.5 pt-1">
            {Array.from({ length: op.terms.numInstallments }, (_, i) => {
              const dueAt = op.scheduleStart + BigInt((i + 1) * op.terms.installmentPeriod);
              const paid = i < op.installmentsPaid;
              const isNext = i === op.installmentsPaid && op.state === EscrowState.Active;
              const late = isNext && nowSec > dueAt;
              const gross =
                i + 1 === op.terms.numInstallments
                  ? op.terms.principal - op.terms.installmentAmount * BigInt(op.terms.numInstallments - 1)
                  : op.terms.installmentAmount;
              const dateStr = new Date(Number(dueAt) * 1000).toLocaleDateString("es-AR", {
                day: "numeric",
                month: "short",
              });
              return (
                <div
                  key={i}
                  className={[
                    "flex items-center justify-between rounded-md border px-3 py-2 text-sm transition-colors",
                    paid
                      ? "border-primary/30 bg-primary/5"
                      : isNext
                        ? late
                          ? "border-destructive/50 bg-destructive/5"
                          : "border-primary/50 bg-card animate-pulse-ring"
                        : "border-border/50 text-muted-foreground",
                  ].join(" ")}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={[
                        "flex h-5 w-5 items-center justify-center rounded-full text-[10px]",
                        paid
                          ? "bg-primary text-primary-foreground"
                          : isNext
                            ? late
                              ? "border border-destructive text-destructive"
                              : "border border-primary text-primary"
                            : "border border-border text-muted-foreground/60",
                      ].join(" ")}
                    >
                      {paid ? "✓" : i + 1}
                    </span>
                    Cuota {i + 1}
                  </span>
                  <span className="font-mono text-xs tabular-nums">
                    {fmtUSDC(gross)} USDC
                    <span className={["ml-3", late ? "text-destructive" : paid ? "text-primary" : "text-muted-foreground"].join(" ")}>
                      {paid ? "pagada" : `vence ${dateStr} (${relativeTime(dueAt)})`}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        )}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
          <Metric icon={<Coins className="h-4 w-4" />} label="Por cuota" value={`${fmtUSDC(op.terms.installmentAmount)} USDC`} mono />
          <Metric icon={<Clock className="h-4 w-4" />} label="Periodicidad" value={`${Math.round(op.terms.installmentPeriod / 86400)} días`} />
          <Metric
            icon={<Lock className="h-4 w-4" />}
            label={
              <>
                Comisión vendedor
                <InfoTip>
                  La comisión de Avalo es <strong>1,5% del precio, siempre</strong>, y la paga el
                  vendedor — descontada de lo que recibe. El <strong>comprador paga exactamente el
                  precio pactado</strong>: nunca interés, nunca recargo. Si el vendedor eligió
                  cobrar todo al contado, paga 3%: el mismo 1,5% de Avalo + 1,5% para el pool que
                  le adelanta el capital.
                </InfoTip>
              </>
            }
            value={`${(op.terms.platformFeeBps / 100).toFixed(2)}%`}
            mono
          />
          <Metric
            icon={op.state === EscrowState.Active ? <Clock className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            label={op.state === EscrowState.Active ? "Próximo vencimiento" : "Estado"}
            value={op.state === EscrowState.Active ? relativeTime(op.nextInstallmentDue) : stateLabelEs[op.state]}
          />
        </div>
      </Card>

      {/* Parties */}
      <div className="grid gap-4 md:grid-cols-2">
        <PartyCard
          role="Comprador"
          address={op.terms.buyer}
          isYou={isBuyer}
          subtitle="Deposita el aval, paga las cuotas"
        />
        <PartyCard
          role="Vendedor"
          address={op.terms.seller}
          isYou={isSeller}
          subtitle="Recibe el neto cuota por cuota"
        />
      </div>

      {/* Lifecycle stepper */}
      <LifecycleStepper state={op.state} />

      {/* State hint — re-animates on every state change */}
      <div
        key={`hint-${op.state}`}
        className="animate-rise-in rounded-md border border-primary/20 bg-card/50 px-4 py-3 text-sm text-muted-foreground"
      >
        {stateHint[op.state]}
      </div>

      {inGrace && (
        <div className="animate-rise-in rounded-md border border-[hsl(42_95%_60%/0.5)] bg-[hsl(42_95%_60%/0.08)] px-4 py-3 text-sm">
          ⏳ La cuota está vencida pero seguís dentro del período de gracia. Pagala ahora y no pasa nada.
        </div>
      )}
      {overdue && (
        <div className="animate-rise-in rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          ⚠ Cuota vencida y gracia agotada: el default ya es ejecutable por cualquiera.
          {isBuyer ? " Pagá AHORA para evitar la liquidación del aval." : " Podés ejecutarlo o esperar el pago."}
        </div>
      )}

      {/* Actions */}
      <Card className="p-6 space-y-4">
        <CardTitle>Acciones</CardTitle>
        {!connected && (
          <p className="text-sm text-muted-foreground inline-flex items-center gap-2">
            <Wallet className="h-4 w-4" /> Conectá una wallet para interactuar.
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          {/* Pending */}
          {op.state === EscrowState.Pending && isSeller && !op.sellerAccepted && cec && (
            <Button loading={busy} onClick={() => run(() => cec.accept(op.address))}>
              <Check className="h-4 w-4" /> Firmar como vendedor
            </Button>
          )}
          {op.state === EscrowState.Pending && isBuyer && op.sellerAccepted && cec && (
            <Button
              loading={busy}
              onClick={() =>
                run(async () => {
                  await ensureAllowance(op.terms.collateralAmount);
                  return cec.deposit(op.address);
                })
              }
            >
              <Lock className="h-4 w-4" /> Depositar aval y firmar
            </Button>
          )}
          {op.state === EscrowState.Pending && (isBuyer || isSeller) && cec && (
            <Button variant="ghost" disabled={busy} onClick={() => run(() => cec.cancel(op.address), { celebrate: false })}>
              Cancelar
            </Button>
          )}

          {/* AwaitingDelivery */}
          {op.state === EscrowState.AwaitingDelivery && isBuyer && cec && (
            <>
              <Button loading={busy} onClick={() => run(() => cec.confirmReceived(op.address))}>
                <Check className="h-4 w-4" /> Confirmar producto recibido
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => run(() => cec.extendDelivery(op.address, 7 * 24 * 3600))}
              >
                <Clock className="h-4 w-4" /> Extender plazo +7 días
              </Button>
            </>
          )}
          {op.state === EscrowState.AwaitingDelivery && isSeller && cec && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                const proof = window.prompt(
                  "Pegá la prueba de entrega (tracking, recibo firmado, link a fotos). Se guarda el hash on-chain:",
                );
                if (!proof?.trim()) return;
                run(() => cec.openDispute(op.address, keccak256(stringToBytes(proof.trim()))), { celebrate: false });
              }}
            >
              <AlertTriangle className="h-4 w-4" /> Entregué y no confirman — abrir disputa
            </Button>
          )}
          {op.state === EscrowState.AwaitingDelivery && deliveryExpired && cec && (
            <Button variant="destructive" loading={busy} onClick={() => run(() => cec.cancelDelivery(op.address), { celebrate: false })}>
              Cancelar por no-entrega (refund al comprador)
            </Button>
          )}

          {/* Disputed */}
          {op.state === EscrowState.Disputed && isArbiter && cec && (
            <>
              <Button loading={busy} onClick={() => run(() => cec.resolveDispute(op.address, true))}>
                Prueba válida → pagar al vendedor
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => run(() => cec.resolveDispute(op.address, false), { celebrate: false })}>
                Prueba inválida → refund al comprador
              </Button>
            </>
          )}
          {op.state === EscrowState.Disputed && !isArbiter && (
            <p className="text-sm text-muted-foreground">En manos del árbitro. Nada que hacer por ahora.</p>
          )}

          {/* Active */}
          {op.state === EscrowState.Active && cec && (
            <>
              <div className="space-y-1.5">
                <Button
                  loading={busy}
                  onClick={() =>
                    run(async () => {
                      await ensureAllowance(nextGross);
                      return cec.payInstallment(op.address);
                    })
                  }
                >
                  <Coins className="h-4 w-4" /> Pagar cuota {op.installmentsPaid + 1}/{op.terms.numInstallments} · {fmtUSDC(nextGross)} USDC
                </Button>
                <p className="text-xs text-muted-foreground">
                  Podés adelantar cuotas cuando quieras — sin recargo, sin interés.
                </p>
              </div>
              {overdue && !isBuyer && (
                <Button variant="outline" disabled={busy} onClick={() => run(() => cec.triggerDefault(op.address), { celebrate: false })}>
                  <AlertTriangle className="h-4 w-4" /> Ejecutar default (cuota vencida)
                </Button>
              )}
            </>
          )}

          {/* Defaulted */}
          {op.state === EscrowState.Defaulted && cec && (
            <Button loading={busy} onClick={() => run(() => cec.settle(op.address))}>
              <Check className="h-4 w-4" /> Settle
            </Button>
          )}
        </div>

        {busy && (
          <p className="text-xs text-muted-foreground">
            Procesando — puede pedir hasta 2 firmas en MetaMask (permiso del USDC + la operación)…
          </p>
        )}
        {actErr && (
          <p className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {actErr}
          </p>
        )}
      </Card>

      {/* Raw terms */}
      <details className="group">
        <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
          Detalles técnicos del contrato <ArrowRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" />
        </summary>
        <pre className="mt-3 overflow-x-auto rounded-lg border border-border bg-card/60 p-4 text-xs font-mono leading-relaxed text-muted-foreground">
{JSON.stringify(
  {
    address: op.address,
    state: stateLabelEs[op.state],
    installmentsPaid: op.installmentsPaid,
    totalPaidGross: op.totalPaidGross.toString(),
    scheduleStart: op.scheduleStart.toString(),
    nextInstallmentDue: op.nextInstallmentDue.toString(),
    remainingPrincipal: op.remainingPrincipal.toString(),
    terms: {
      ...op.terms,
      collateralAmount: op.terms.collateralAmount.toString(),
      principal: op.terms.principal.toString(),
      installmentAmount: op.terms.installmentAmount.toString(),
    },
  },
  null,
  2,
)}
        </pre>
      </details>
    </div>
  );
}

/** Hover/focus tooltip behind a tiny "i" — for terms that need a one-paragraph explainer. */
function InfoTip({ children }: { children: React.ReactNode }) {
  return (
    <span className="group/tip relative ml-1 inline-flex">
      <button
        type="button"
        aria-label="Más información"
        className="flex h-3.5 w-3.5 cursor-help items-center justify-center rounded-full border border-muted-foreground/50 text-[9px] leading-none text-muted-foreground transition-colors hover:border-primary hover:text-primary focus:outline-none focus-visible:border-primary focus-visible:text-primary"
      >
        i
      </button>
      <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-72 -translate-x-1/2 rounded-md border border-border bg-card p-3 text-left text-xs normal-case tracking-normal text-muted-foreground opacity-0 shadow-[0_8px_30px_-6px_rgba(0,0,0,0.6)] transition-all duration-200 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100 [&_strong]:text-foreground">
        {children}
      </span>
    </span>
  );
}

function LifecycleStepper({ state }: { state: EscrowState }) {
  const STEPS = ["Acuerdo", "Aval", "Entrega", "Cuotas", "Cerrado"];

  // How far along the happy path we are (index of the current step), plus terminal flavor.
  const map: Record<EscrowState, { current: number; tone: "ok" | "bad" | "gray"; label?: string }> = {
    [EscrowState.Pending]: { current: 1, tone: "ok" },
    [EscrowState.AwaitingDelivery]: { current: 2, tone: "ok" },
    [EscrowState.Disputed]: { current: 2, tone: "bad", label: "En disputa" },
    [EscrowState.Active]: { current: 3, tone: "ok" },
    [EscrowState.Defaulted]: { current: 3, tone: "bad", label: "Default" },
    [EscrowState.Completed]: { current: 5, tone: "ok" },
    [EscrowState.Settled]: { current: 5, tone: "gray", label: "Liquidado" },
    [EscrowState.Cancelled]: { current: 5, tone: "gray", label: "Cancelado" },
  };
  const { current, tone, label } = map[state];
  const pct = Math.min((current / (STEPS.length - 1)) * 100, 100);
  const lineColor = tone === "bad" ? "bg-destructive" : tone === "gray" ? "bg-muted-foreground" : "bg-primary";

  return (
    <div className="rounded-lg border border-border bg-card/40 px-6 py-5">
      <div className="relative">
        {/* track */}
        <div className="absolute left-0 right-0 top-[9px] h-px bg-border" />
        {/* fill — animates on state change */}
        <div
          className={`absolute left-0 top-[9px] h-px ${lineColor} transition-all duration-1000 ease-out`}
          style={{ width: `${pct}%` }}
        />
        <div className="relative flex justify-between">
          {STEPS.map((s, i) => {
            const done = i < current;
            const isCurrent = i === current;
            const final = label && i === STEPS.length - 1;
            return (
              <div key={s} className="flex flex-col items-center gap-2">
                <div
                  className={[
                    "flex h-[19px] w-[19px] items-center justify-center rounded-full border text-[10px] transition-all duration-500",
                    done
                      ? `${tone === "bad" && i >= current - 1 ? "border-destructive bg-destructive/20 text-destructive" : "border-primary bg-primary text-primary-foreground"}`
                      : isCurrent
                        ? // solid background so the progress line doesn't bleed through the number
                          tone === "bad"
                          ? "border-destructive bg-background text-destructive animate-pulse-ring"
                          : "border-primary bg-background text-primary animate-pulse-ring"
                        : "border-border bg-background text-muted-foreground/50",
                  ].join(" ")}
                >
                  {done ? "✓" : i + 1}
                </div>
                <span
                  className={[
                    "font-mono text-[10px] uppercase tracking-wider transition-colors",
                    final
                      ? tone === "bad"
                        ? "text-destructive"
                        : "text-muted-foreground"
                      : done || isCurrent
                        ? "text-foreground"
                        : "text-muted-foreground/50",
                  ].join(" ")}
                >
                  {final ? label : s}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Metric({
  icon,
  label,
  value,
  mono,
}: {
  icon: React.ReactNode;
  label: React.ReactNode;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="space-y-1">
      <div className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className={["text-sm", mono ? "font-mono tabular-nums" : ""].join(" ")}>{value}</div>
    </div>
  );
}

function PartyCard({
  role,
  address,
  isYou,
  subtitle,
}: {
  role: string;
  address: string;
  isYou: boolean;
  subtitle: string;
}) {
  return (
    <Card className={["p-5 space-y-2", isYou ? "border-primary/50 bg-primary/5" : ""].join(" ")}>
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wider text-muted-foreground">{role}</span>
        {isYou && <Badge tone="primary">Vos</Badge>}
      </div>
      <code className="block font-mono text-sm break-all">{shortAddr(address)}</code>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
    </Card>
  );
}
