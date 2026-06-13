import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle, CardDescription } from "@/components/ui/Card";
import { ShieldCheck, Lock, AlertTriangle } from "@/components/Icons";

export const metadata = { title: "Security — Avalo" };

export default function SecurityPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-10 animate-fade-in">
      <header className="space-y-3">
        <Badge tone="primary">Security</Badge>
        <h1 className="text-4xl font-semibold tracking-tight">Modelo de seguridad</h1>
        <p className="text-muted-foreground text-lg">
          Avalo minimiza confianza por diseño. Esto es lo que el protocolo garantiza, lo que no, y dónde estamos.
        </p>
      </header>

      <section className="grid gap-4">
        <Item
          icon={<Lock className="h-5 w-5" />}
          title="No-custodial por contrato"
          body="Cada operación es un contrato independiente (clone EIP-1167). El aval solo puede moverse según las reglas: devolución al completar, liquidación parcial en default. No existe función de retiro administrativo ni upgrade sobre operaciones ya creadas."
        />
        <Item
          icon={<ShieldCheck className="h-5 w-5" />}
          title="Las cuotas nunca pasan por nosotros"
          body="payInstallment transfiere directo de comprador a vendedor (menos fee). El contrato solo retiene el aval. Superficie de ataque mínima: el balance del contrato nunca excede el aval de esa operación."
        />
        <Item
          icon={<AlertTriangle className="h-5 w-5" />}
          title="Lo que NO cubre el protocolo"
          body="La existencia y entrega del bien físico. Eso es confianza entre partes, como en toda compra P2P. Roadmap: confirmación dual de entrega y arbitraje opcional para montos altos."
        />
      </section>

      <Card className="p-6 space-y-3">
        <CardTitle>Estado de auditoría</CardTitle>
        <CardDescription className="leading-relaxed">
          Pre-MVP en testnet. Suite de 18 tests cubriendo happy path, defaults, liquidación, rounding y
          re-inicialización. Auditoría externa planificada antes de cualquier despliegue en mainnet.
          El código es open source — reportes de vulnerabilidades a{" "}
          <a className="text-primary hover:underline" href="mailto:security@avalo.xyz">security@avalo.xyz</a>.
        </CardDescription>
      </Card>
    </div>
  );
}

function Item({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <Card className="p-6 flex gap-4">
      <div className="flex-shrink-0 inline-flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
        {icon}
      </div>
      <div className="space-y-1.5">
        <h3 className="font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{body}</p>
      </div>
    </Card>
  );
}
