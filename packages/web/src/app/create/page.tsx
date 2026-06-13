"use client";

import { useMemo, useState } from "react";
import { usePublicClient, useWalletClient, useAccount, useSwitchChain, useChainId } from "wagmi";
import { parseUnits, formatUnits, keccak256, stringToBytes } from "viem";
import { CecClient, computeInstallmentAmount, validateSchedule } from "@cec/sdk";
import { factoryAddress, poolAddress, fallbackWalletClient } from "@/lib/wagmi";
import { MOCK_MODE } from "@/lib/mock";
import { Card, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Coins, Lock, Clock, Spark, AlertTriangle, Check, ArrowRight } from "@/components/Icons";
import { SuccessModal } from "@/components/fx/SuccessModal";

const EXAMPLES = [
  { label: "MacBook Pro usada", principal: "2500", collateralPct: 110, n: 6 },
  { label: "iPhone 16", principal: "1000", collateralPct: 110, n: 4 },
  { label: "Bici eléctrica", principal: "1500", collateralPct: 115, n: 5 },
];

// Protocol-standard default penalty. Fixed in the consumer app: with same-token collateral a
// 0% penalty makes defaulting cost the same as paying (installments become theater), and a
// seller-chosen penalty is abusive. 10% also pairs with the 110% minimum collateral so the
// liquidation always covers principal + penalty. The contract stays flexible (0-20%) for B2B.
const PENALTY_BPS = 1000;

const TOKENS = [
  {
    symbol: "USDC",
    name: "USD Coin",
    address: "0x036CbD53842c5426634e7929541eC2318f3dCF7e", // Base Sepolia
    enabled: true,
  },
  { symbol: "wstETH", name: "Lido Staked ETH", address: "", enabled: false },
  { symbol: "WBTC", name: "Wrapped Bitcoin", address: "", enabled: false },
] as const;

export default function CreatePage() {
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  const { address: connected, chainId: walletChainId } = useAccount();
  const appChainId = useChainId();
  const { switchChain, isPending: switching } = useSwitchChain();
  const wrongNetwork = Boolean(connected && walletChainId !== appChainId);

  const [role, setRole] = useState<"buyer" | "seller">("buyer");
  const [counterparty, setCounterparty] = useState("");
  const [payoutMode, setPayoutMode] = useState<"installments" | "upfront">("installments");
  const [deliveryDays, setDeliveryDays] = useState(7);
  const [itemTitle, setItemTitle] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const penaltyBps = PENALTY_BPS;
  const [token, setToken] = useState("0x036CbD53842c5426634e7929541eC2318f3dCF7e"); // Base Sepolia USDC
  const [principalUsd, setPrincipalUsd] = useState("1000");
  const [collateralPct, setCollateralPct] = useState(110);
  const [numInstallments, setNumInstallments] = useState(4);
  const [periodDays, setPeriodDays] = useState(30);
  const [graceDays, setGraceDays] = useState(2);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [createdEscrow, setCreatedEscrow] = useState<string | null>(null);
  const [createdTx, setCreatedTx] = useState<string>("");
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => {
    try {
      const principal = parseUnits(principalUsd || "0", 6);
      const collateral = (principal * BigInt(collateralPct)) / 100n;
      const installment = computeInstallmentAmount(principal, numInstallments);
      validateSchedule(principal, numInstallments, installment);
      const lastInstallment = principal - installment * BigInt(numInstallments - 1);
      const totalPeriod = numInstallments * periodDays;
      return {
        ok: true as const,
        principal,
        collateral,
        installment,
        lastInstallment,
        totalDays: totalPeriod,
        firstDue: `~${periodDays}d`,
      };
    } catch (e: any) {
      return { ok: false as const, error: e?.message ?? "invalid" };
    }
  }, [principalUsd, collateralPct, numInstallments, periodDays]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      if (MOCK_MODE) {
        await new Promise((r) => setTimeout(r, 800));
        setResult("Mock: operation created (no on-chain tx). Disable mock mode to create for real.");
        return;
      }
      if (!connected) throw new Error("Conectá una wallet primero.");
      if (wrongNetwork) throw new Error("Tu wallet está en otra red. Tocá 'Cambiar a Base Sepolia' arriba.");
      const signer = walletClient ?? fallbackWalletClient(connected);
      if (!publicClient || !signer) throw new Error("No encontré una wallet inyectada (¿MetaMask instalado?).");
      if (!preview.ok) throw new Error(preview.error);
      const cec = new CecClient({
        publicClient: publicClient as any,
        walletClient: signer as any,
        factory: factoryAddress,
      });
      const { escrow, txHash } = await cec.createOperation({
        buyer: (role === "buyer" ? connected : counterparty) as `0x${string}`,
        seller: (role === "seller" ? connected : counterparty) as `0x${string}`,
        token: token as `0x${string}`,
        principal: preview.principal,
        collateralAmount: preview.collateral,
        numInstallments,
        installmentPeriod: periodDays * 24 * 3600,
        gracePeriod: graceDays * 24 * 3600,
        activationDeadlineOffset: 7 * 24 * 3600,
        deliveryWindow: deliveryDays * 24 * 3600,
        defaultPenaltyBps: penaltyBps,
        // Payout mode is the seller's call. Buyer-created operations are always
        // installment-mode; a seller who wants upfront creates the operation themselves.
        payoutMode: role === "seller" && payoutMode === "upfront" ? 1 : 0,
        pool: role === "seller" && payoutMode === "upfront" ? poolAddress : undefined,
        upfrontDiscountBps: role === "seller" && payoutMode === "upfront" ? 300 : 0,
        itemHash: itemTitle.trim()
          ? keccak256(stringToBytes(`${itemTitle.trim()}\n${itemDesc.trim()}`))
          : undefined,
      });
      setResult("ok");
      setCreatedEscrow(escrow);
      setCreatedTx(txHash);
      setModalOpen(true);
    } catch (err: any) {
      setError(err.shortMessage ?? err.message ?? String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px] animate-fade-in">
      <div className="space-y-6">
        {wrongNetwork && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3">
            <span className="text-sm text-destructive">
              Tu wallet está en otra red — Avalo corre en Base Sepolia.
            </span>
            <Button size="sm" loading={switching} onClick={() => switchChain({ chainId: appChainId })}>
              Cambiar a Base Sepolia
            </Button>
          </div>
        )}

        <header className="space-y-2">
          <Badge tone="accent"><Spark className="h-3.5 w-3.5" /> New operation</Badge>
          <h1 className="text-3xl font-semibold tracking-tight">Crear cuotas P2P</h1>
          <p className="text-sm text-muted-foreground">
            Cualquiera de las dos partes crea la operación. La otra la encuentra en
            Operations y firma: el vendedor con su consentimiento, el comprador bloqueando el aval.
            Las cuotas arrancan recién cuando el comprador confirma que recibió el producto.
          </p>
        </header>

        {/* Role */}
        <Card className="p-6 space-y-4">
          <CardTitle>¿Quién sos en esta operación?</CardTitle>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: "buyer", title: "Soy el comprador", sub: "Bloqueo el aval y pago las cuotas" },
                { id: "seller", title: "Soy el vendedor", sub: "Entrego el producto y cobro" },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRole(r.id)}
                className={[
                  "rounded-md border p-4 text-left transition-colors cursor-pointer",
                  role === r.id
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/40",
                ].join(" ")}
              >
                <div className={role === r.id ? "font-semibold text-primary" : "font-semibold"}>{r.title}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{r.sub}</div>
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {role === "buyer"
              ? "Vos creás y el vendedor tendrá que firmar antes de que puedas depositar el aval."
              : "Vos creás con consentimiento implícito; el comprador firma depositando el aval."}
          </p>
        </Card>

        {/* The item — personalized, hashed on-chain */}
        <Card className="p-6 space-y-5">
          <div>
            <CardTitle>{role === "seller" ? "¿Qué estás vendiendo?" : "¿Qué le estás comprando?"}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Describilo con tus palabras. El hash queda grabado en el contrato — prueba
              inmutable de qué acordaron, sin exponer los detalles on-chain.
            </p>
          </div>
          <Input
            label="El bien"
            placeholder={
              role === "seller"
                ? 'ej: "Notebook Lenovo T14, 16GB RAM, batería nueva"'
                : 'ej: "Notebook Lenovo T14 de Juan, como la vi el martes"'
            }
            value={itemTitle}
            onChange={(e) => setItemTitle(e.target.value)}
          />
          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Detalles (opcional)
            </label>
            <textarea
              value={itemDesc}
              onChange={(e) => setItemDesc(e.target.value)}
              rows={2}
              placeholder="Estado, accesorios, condiciones de entrega…"
              className="w-full rounded-md border border-border bg-background/60 px-3 py-2 text-sm placeholder:text-muted-foreground/60 focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 focus:ring-offset-background"
            />
          </div>
        </Card>

        {/* Examples */}
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <CardTitle>Ejemplos rápidos</CardTitle>
            <span className="text-xs text-muted-foreground">Tocá para precargar</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setItemTitle(p.label);
                  setPrincipalUsd(p.principal);
                  setCollateralPct(p.collateralPct);
                  setNumInstallments(p.n);
                }}
                className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted/50 hover:border-primary/40 transition-colors"
              >
                {p.label} · {p.principal} USDC · {p.n} cuotas
              </button>
            ))}
          </div>
        </Card>

        <form onSubmit={onSubmit} className="space-y-5">
          <Card className="p-6 space-y-5">
            <CardTitle>La otra parte</CardTitle>
            <Input
              label={role === "buyer" ? "Wallet del vendedor" : "Wallet del comprador"}
              placeholder="0x…"
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              hint={
                role === "buyer"
                  ? "Quien entrega el producto y cobra las cuotas."
                  : "Quien bloquea el aval y paga las cuotas."
              }
            />
            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Moneda
              </label>
              <div className="flex gap-1.5">
                {TOKENS.map((t) => (
                  <button
                    key={t.symbol}
                    type="button"
                    disabled={!t.enabled}
                    onClick={() => t.enabled && setToken(t.address)}
                    className={[
                      "h-11 flex-1 rounded-md border text-sm font-mono transition-colors",
                      !t.enabled
                        ? "cursor-not-allowed border-border/50 text-muted-foreground/40"
                        : token === t.address
                          ? "cursor-pointer border-primary bg-primary/10 text-primary"
                          : "cursor-pointer border-border text-muted-foreground hover:border-primary/40",
                    ].join(" ")}
                    title={t.enabled ? t.name : `${t.name} — próximamente (aval volátil, roadmap)`}
                  >
                    {t.symbol}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Aval y cuotas en la misma moneda. wstETH y WBTC llegan con el oráculo de precios.
              </p>
            </div>
            <Input
              label="Plazo de entrega"
              value={String(deliveryDays)}
              onChange={(e) => setDeliveryDays(parseInt(e.target.value || "0", 10))}
              type="number"
              rightSlot="días"
              hint="Tiempo para entregar y confirmar después del depósito del aval. El comprador puede extenderlo. Si vence sin confirmación, el aval vuelve solo."
            />
          </Card>

          {/* Seller payout mode — seller's economics, only the seller chooses it */}
          {role === "seller" && (
          <Card className="p-6 space-y-4">
            <CardTitle>¿Cómo querés cobrar?</CardTitle>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPayoutMode("installments")}
                className={[
                  "rounded-md border p-4 text-left transition-colors cursor-pointer",
                  payoutMode === "installments"
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/40",
                ].join(" ")}
              >
                <div className={payoutMode === "installments" ? "font-semibold text-primary" : "font-semibold"}>
                  Cuota a cuota
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  Cobra el neto de cada cuota al instante en que el comprador paga. Sin descuento.
                </div>
              </button>
              <button
                type="button"
                onClick={() => setPayoutMode("upfront")}
                className={[
                  "rounded-md border p-4 text-left transition-colors cursor-pointer",
                  payoutMode === "upfront"
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/40",
                ].join(" ")}
              >
                <div className={payoutMode === "upfront" ? "font-semibold text-primary" : "font-semibold"}>
                  Todo al contado
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  El pool de liquidez le paga el total al confirmar la entrega, menos 3% de descuento.
                  Las cuotas del comprador repagan al pool.
                </div>
              </button>
            </div>
            {payoutMode === "upfront" && (
              <p className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
                Cobrás al instante de la confirmación de entrega, con 3% de descuento:{" "}
                <strong className="text-foreground">1,5% es la comisión de Avalo</strong> (la misma
                que pagarías en cuotas) + <strong className="text-foreground">1,5% es el costo del
                capital</strong> que el pool te adelanta — ~60 días antes. Anualizado es ~9%, contra
                el 24–60% del factoring tradicional. El comprador sigue sin pagar interés.
              </p>
            )}
          </Card>
          )}

          <Card className="p-6 space-y-5">
            <div>
              <CardTitle>Términos económicos</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Tu propuesta. La otra parte ve todos los términos antes de firmar — si no le
                cierran, no firma y no pasa nada.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Principal"
                value={principalUsd}
                onChange={(e) => setPrincipalUsd(e.target.value)}
                rightSlot="USDC"
                type="number"
                inputMode="decimal"
              />
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Colateral
                </label>
                <div className="flex h-11 items-center gap-3 rounded-md border border-border bg-background/60 px-3">
                  <input
                    type="range"
                    // floor = 100% + penalización: la liquidación siempre cubre deuda + penalty
                    min={100 + PENALTY_BPS / 100}
                    max={150}
                    step={5}
                    value={collateralPct}
                    onChange={(e) => setCollateralPct(parseInt(e.target.value, 10))}
                    className="flex-1 accent-primary"
                  />
                  <span className="font-mono tabular-nums text-sm w-12 text-right">{collateralPct}%</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {preview.ok ? `${formatUnits(preview.collateral, 6)} USDC bloqueados` : "—"}
                </p>
              </div>
              <Input
                label="Cuotas"
                value={String(numInstallments)}
                onChange={(e) => setNumInstallments(parseInt(e.target.value || "0", 10))}
                type="number"
                min={1}
                max={36}
              />
              <Input
                label="Periodicidad"
                value={String(periodDays)}
                onChange={(e) => setPeriodDays(parseInt(e.target.value || "0", 10))}
                type="number"
                rightSlot="días"
              />
              <Input
                label="Período de gracia"
                value={String(graceDays)}
                onChange={(e) => setGraceDays(parseInt(e.target.value || "0", 10))}
                type="number"
                rightSlot="días"
                hint="Tiempo de tolerancia antes de poder triggerear default."
              />
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Penalización por default
                </label>
                <div className="flex h-11 items-center justify-between rounded-md border border-border bg-background/60 px-3">
                  <span className="font-mono text-sm">10%</span>
                  <span className="text-xs text-muted-foreground">estándar del protocolo</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Si el comprador deja de pagar, el vendedor cobra la deuda restante + 10%, desde
                  el aval. Fija para todos: es lo que hace que defaultear no sea gratis, sin que
                  nadie pueda abusar de ella.
                </p>
              </div>
            </div>
          </Card>

          {!preview.ok && (
            <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
              <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>{preview.error}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Button type="submit" size="lg" loading={busy} disabled={!preview.ok}>
              {MOCK_MODE ? "Crear (mock)" : "Crear operación"}
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button type="button" variant="ghost" size="lg">
              Cancelar
            </Button>
          </div>

          {result && createdEscrow && !modalOpen && (
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-success/40 bg-success/5 p-3 text-sm">
              <Check className="h-4 w-4 flex-shrink-0 text-success" />
              <span>Operación creada.</span>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="link-kinetic cursor-pointer text-primary"
              >
                Compartir →
              </button>
              <a
                href={`https://sepolia.basescan.org/tx/${createdTx}`}
                target="_blank"
                rel="noreferrer"
                className="link-kinetic ml-auto font-mono text-xs text-muted-foreground hover:text-foreground"
              >
                tx en Basescan ↗
              </a>
            </div>
          )}
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-xs text-destructive flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </form>
      </div>

      {/* Summary sidebar */}
      <aside className="lg:sticky lg:top-24 self-start">
        <Card className="p-6 space-y-5">
          <div className="space-y-1">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">Resumen</span>
            <h2 className="text-lg font-semibold">Vista previa del contrato</h2>
          </div>

          {preview.ok ? (
            <>
              {itemTitle.trim() && (
                <div className="rounded-md border border-border bg-background/60 px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">El bien</div>
                  <div className="mt-0.5 text-sm">{itemTitle.trim()}</div>
                </div>
              )}
              <Row icon={<Coins className="h-4 w-4" />} label="Total a pagar">
                <span className="font-mono tabular-nums">{formatUnits(preview.principal, 6)} USDC</span>
              </Row>
              <Row icon={<Lock className="h-4 w-4" />} label="Colateral bloqueado">
                <span className="font-mono tabular-nums">{formatUnits(preview.collateral, 6)} USDC</span>
              </Row>
              <Row icon={<Coins className="h-4 w-4" />} label="Por cuota">
                <span className="font-mono tabular-nums">{formatUnits(preview.installment, 6)} USDC</span>
              </Row>
              {preview.lastInstallment !== preview.installment && (
                <Row icon={<Coins className="h-4 w-4" />} label="Última cuota">
                  <span className="font-mono tabular-nums text-xs text-muted-foreground">
                    {formatUnits(preview.lastInstallment, 6)} USDC
                  </span>
                </Row>
              )}
              <Row icon={<Clock className="h-4 w-4" />} label="Duración total">
                <span>{preview.totalDays} días</span>
              </Row>
              <Row icon={<AlertTriangle className="h-4 w-4" />} label="Penalización default">
                <span className="font-mono tabular-nums">{penaltyBps / 100}%</span>
              </Row>
              <div className="border-t border-border pt-4 mt-4">
                <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-xs text-muted-foreground leading-relaxed">
                  Pagás <strong className="text-foreground">{formatUnits(preview.principal, 6)} USDC</strong> en{" "}
                  <strong className="text-foreground">{numInstallments} cuotas</strong>. Al terminar, te devolvemos{" "}
                  <strong className="text-foreground">{formatUnits(preview.collateral, 6)} USDC</strong>{" "}
                  de colateral.
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Ajustá los valores para ver la vista previa.</p>
          )}
        </Card>
      </aside>

      {createdEscrow && (
        <SuccessModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          escrow={createdEscrow}
          txHash={createdTx}
          itemTitle={itemTitle.trim()}
          role={role}
        />
      )}
    </div>
  );
}

function Row({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="text-sm">{children}</span>
    </div>
  );
}
