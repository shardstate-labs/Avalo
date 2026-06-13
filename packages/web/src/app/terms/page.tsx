import { Badge } from "@/components/ui/Badge";

export const metadata = { title: "Terms — Avalo" };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 animate-fade-in">
      <header className="space-y-3">
        <Badge tone="neutral">Legal</Badge>
        <h1 className="text-4xl font-semibold tracking-tight">Términos de uso</h1>
        <p className="text-sm text-muted-foreground">Borrador — testnet únicamente. No constituye asesoramiento legal ni financiero.</p>
      </header>

      <div className="space-y-6 text-sm text-muted-foreground leading-relaxed">
        <Clause n="1" title="Naturaleza del servicio">
          Avalo provee una interfaz para interactuar con smart contracts públicos de escrow en cuotas.
          Avalo no custodia fondos, no otorga crédito, no es contraparte de las operaciones y no
          intermedia pagos entre usuarios.
        </Clause>
        <Clause n="2" title="Testnet">
          La versión actual opera exclusivamente en redes de prueba (Base Sepolia). Los tokens
          involucrados no tienen valor económico. El software se provee &quot;as is&quot;, sin garantías.
        </Clause>
        <Clause n="3" title="Riesgos">
          Los smart contracts pueden contener errores. Las operaciones P2P sobre bienes físicos
          dependen de la buena fe de las partes en cuanto a existencia y entrega del bien.
          El usuario es responsable de custodiar sus claves privadas.
        </Clause>
        <Clause n="4" title="Fees">
          La plataforma cobra un fee por cuota, visible antes de crear cada operación e inmutable
          una vez desplegado el contrato.
        </Clause>
        <Clause n="5" title="Jurisdicción">
          A definir antes del lanzamiento en mainnet, junto con la estructura legal del proyecto.
        </Clause>
      </div>
    </div>
  );
}

function Clause({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h2 className="text-base font-semibold text-foreground">
        {n}. {title}
      </h2>
      <p>{children}</p>
    </section>
  );
}
