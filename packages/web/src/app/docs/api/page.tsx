import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle, CardDescription } from "@/components/ui/Card";

export const metadata = { title: "API — Avalo" };

const SNIPPET_CREATE = `import { createPublicClient, createWalletClient, http, parseUnits } from "viem";
import { baseSepolia } from "viem/chains";
import { CecClient } from "@cec/sdk";

const cec = new CecClient({
  publicClient: createPublicClient({ chain: baseSepolia, transport: http() }),
  walletClient,                       // signer del comprador
  factory: "0x…",                     // factory de Avalo en Base Sepolia
});

const { escrow, txHash } = await cec.createOperation({
  buyer, seller,
  token: USDC,
  principal: parseUnits("1000", 6),
  collateralAmount: parseUnits("1100", 6),
  numInstallments: 4,
  installmentPeriod: 30 * 86400,      // 30 días
  gracePeriod: 2 * 86400,             // 2 días
  activationDeadlineOffset: 7 * 86400,
});`;

const SNIPPET_LIFECYCLE = `// El comprador aprueba y deposita el aval
await cec.approveToken(USDC, escrow, parseUnits("1100", 6));
await cec.deposit(escrow);

// Cada período: aprobar la cuota y pagarla
await cec.approveToken(USDC, escrow, snap.terms.installmentAmount);
await cec.payInstallment(escrow);

// Estado en cualquier momento
const snap = await cec.snapshot(escrow);
// → state, installmentsPaid, nextInstallmentDue, remainingPrincipal…`;

const SNIPPET_REST = `# Indexer REST (Ponder)
GET /operations?buyer=0x…&limit=50
GET /operations/:escrowAddress
# → operación + cuotas pagadas + timeline de eventos

# Webhooks (roadmap): on-status-change por operación`;

export default function ApiDocsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-10 animate-fade-in">
      <header className="space-y-3">
        <Badge tone="accent">B2B / Developers</Badge>
        <h1 className="text-4xl font-semibold tracking-tight">API reference</h1>
        <p className="text-muted-foreground text-lg">
          Tres formas de integrar: SDK TypeScript (recomendada), contratos directos, o REST del indexer.
        </p>
      </header>

      <Section
        title="1. Crear una operación"
        body="El SDK valida el cronograma off-chain (misma aritmética que el contrato) antes de enviar la transacción."
        code={SNIPPET_CREATE}
      />
      <Section
        title="2. Ciclo de vida"
        body="deposit → payInstallment × N → el contrato cierra solo. triggerDefault/settle disponibles para keepers."
        code={SNIPPET_LIFECYCLE}
      />
      <Section
        title="3. Lectura vía REST"
        body="El indexer expone las operaciones ya parseadas, con historial de cuotas y eventos. Ideal para dashboards sin tocar RPC."
        code={SNIPPET_REST}
      />

      <Card className="p-6 space-y-2">
        <CardTitle>Sandbox</CardTitle>
        <CardDescription>
          Todo corre en Base Sepolia. Pedí USDC de testnet en el faucet de Circle y ETH en el de Base.
          Partnerships: <a className="text-primary hover:underline" href="mailto:partners@avalo.xyz">partners@avalo.xyz</a>.
        </CardDescription>
      </Card>
    </div>
  );
}

function Section({ title, body, code }: { title: string; body: string; code: string }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <p className="text-sm text-muted-foreground">{body}</p>
      <pre className="overflow-x-auto rounded-lg border border-border bg-card/60 p-5 text-xs font-mono leading-relaxed text-muted-foreground">
        {code}
      </pre>
    </section>
  );
}
