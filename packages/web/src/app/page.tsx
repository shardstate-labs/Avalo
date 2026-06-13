import { LinkButton } from "@/components/ui/LinkButton";
import { Badge } from "@/components/ui/Badge";
import { ArrowRight, Check } from "@/components/Icons";
import { Reveal } from "@/components/fx/Reveal";
import { Magnetic } from "@/components/fx/Magnetic";
import { CountUp } from "@/components/fx/CountUp";
import { EscrowDemo } from "@/components/fx/EscrowDemo";
import { CollateralTicker } from "@/components/fx/CollateralTicker";

export default function HomePage() {
  return (
    <div className="space-y-32">
      {/* ── Hero ── */}
      <section className="pt-16 md:pt-24">
        <Reveal>
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">
            Cuotas P2P · no-custodial · Base
          </p>
        </Reveal>
        <h1 className="text-mega mt-6 max-w-4xl text-balance">
          {["Comprá", "en", "cuotas."].map((w, i) => (
            <span
              key={w}
              className="inline-block animate-rise-in"
              style={{ animationDelay: `${120 + i * 90}ms` }}
            >
              {w}&nbsp;
            </span>
          ))}
          <br />
          {["Tu", "cripto", "te", "avala."].map((w, i) => (
            <span
              key={w}
              className="inline-block animate-rise-in font-display italic font-normal text-primary"
              style={{ animationDelay: `${420 + i * 90}ms` }}
            >
              {w}&nbsp;
            </span>
          ))}
        </h1>
        <Reveal delay={220}>
          <p className="mt-8 max-w-xl text-lg text-muted-foreground leading-relaxed">
            Tu cripto queda como aval en un contrato que nadie controla — ni nosotros.
            Pagás cuota por cuota. Al terminar, el aval vuelve íntegro a tu wallet.
            Sin tarjeta. Sin banco. Sin intereses.
          </p>
        </Reveal>
        <Reveal delay={340}>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Magnetic>
              <LinkButton size="lg" href="/create">
                Crear operación <ArrowRight className="h-4 w-4" />
              </LinkButton>
            </Magnetic>
            <a href="#demo" className="link-kinetic text-sm text-muted-foreground hover:text-foreground">
              o jugá con el protocolo ↓
            </a>
          </div>
        </Reveal>

        {/* live stats strip */}
        <Reveal delay={460}>
          <div className="mt-20 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-4">
            <Stat label="Aval bloqueado" value={<CountUp to={4660} prefix="$" />} note="USDC testnet" />
            <Stat label="Operaciones" value={<CountUp to={5} />} note="Base Sepolia" />
            <Stat label="Interés al comprador" value={<CountUp to={0} suffix="%" />} note="siempre" />
            <Stat label="Fee por cuota" value={<CountUp to={1.5} decimals={1} suffix="%" />} note="baja con uso" />
          </div>
        </Reveal>
      </section>

      {/* ── Playable protocol ── */}
      <section id="demo" className="space-y-8 scroll-mt-24">
        <Reveal>
          <div className="max-w-2xl space-y-4">
            <h2 className="text-giant">
              No te lo contamos.
              <br />
              <span className="font-display italic font-normal text-primary">Jugalo.</span>
            </h2>
            <p className="text-muted-foreground">
              Esto de abajo son las reglas exactas del smart contract. Pagá las cuotas y mirá
              el aval volver. O dejá de pagar y mirá cómo se liquida: el vendedor cobra lo que
              falta, vos recuperás el resto. Nadie pierde más de lo pactado.
            </p>
          </div>
        </Reveal>
        <Reveal delay={150}>
          <EscrowDemo />
        </Reveal>
      </section>

      {/* ── Manifesto rows ── */}
      <section className="space-y-2">
        <Reveal>
          <h2 className="text-giant mb-12 max-w-3xl">
            El crédito, sin los
            <span className="font-display italic font-normal text-primary"> permisos</span>.
          </h2>
        </Reveal>
        <ManifestoRow
          n="01"
          title="Nadie custodia tu plata"
          body="Cada operación es un contrato independiente on-chain. Las cuotas van directo de tu wallet a la del vendedor. El contrato solo retiene el aval — y solo según las reglas que firmaste."
        />
        <ManifestoRow
          n="02"
          title="El peor caso está acotado"
          body="¿Dejaste de pagar? El contrato liquida del aval exactamente lo que faltaba, ni un peso más. El excedente vuelve solo. No hay deuda que crece, no hay veraz, no hay llamados."
        />
        <ManifestoRow
          n="03"
          title="Tu cripto sigue siendo tuya"
          body="No vendés para comprar. Mantenés exposición al activo mientras pagás. Roadmap: el aval genera yield mientras está bloqueado — te pagan por comprar en cuotas."
        />
        <ManifestoRow
          n="04"
          title="Cuanto más usás, menos pagás"
          body="Sistema de afinidad on-chain: tu historial sin disputas baja la comisión de 3% a 0.5%. Tu reputación es un asset, no un puntaje secreto de un banco."
        />
      </section>

      {/* ── Collateral roadmap with live prices ── */}
      <section className="space-y-8">
        <Reveal>
          <div className="max-w-2xl space-y-4">
            <h2 className="text-giant">
              Tu aval, en lo que
              <span className="font-display italic font-normal text-primary"> ya tenés</span>.
            </h2>
            <p className="text-muted-foreground">
              MVP: USDC. Roadmap: los activos de mayor capitalización del mercado como aval,
              con oráculo de precios y margen de seguridad. Precios en vivo:
            </p>
          </div>
        </Reveal>
        <Reveal delay={150}>
          <CollateralTicker />
        </Reveal>
        <Reveal delay={250}>
          <p className="font-mono text-[11px] text-muted-foreground">
            datos: CoinGecko · refresh 60s · el aval volátil exige margen extra (ver docs)
          </p>
        </Reveal>
      </section>

      {/* ── Comparison ── */}
      <section>
        <Reveal>
          <div className="overflow-hidden rounded-lg border border-border bg-card/60 backdrop-blur-sm">
            <header className="border-b border-border px-6 py-5">
              <h2 className="text-xl font-semibold tracking-tight">Avalo vs. lo que ya conocés</h2>
            </header>
            <div className="grid grid-cols-4 text-sm">
              <Cell head>—</Cell>
              <Cell head>Marketplace</Cell>
              <Cell head>Tarjeta</Cell>
              <Cell head highlight>Avalo</Cell>

              <Cell>Interés en cuotas</Cell>
              <Cell muted>15–40% anual</Cell>
              <Cell muted>40–90% anual</Cell>
              <Cell highlight><Check className="mr-1 inline h-4 w-4 text-primary" />0%</Cell>

              <Cell>Necesitás banco</Cell>
              <Cell muted>Sí</Cell>
              <Cell muted>Sí</Cell>
              <Cell highlight><Check className="mr-1 inline h-4 w-4 text-primary" />No</Cell>

              <Cell>Custodia</Cell>
              <Cell muted>Plataforma</Cell>
              <Cell muted>Banco</Cell>
              <Cell highlight><Check className="mr-1 inline h-4 w-4 text-primary" />Smart contract</Cell>

              <Cell>P2P real</Cell>
              <Cell muted>Limitado</Cell>
              <Cell muted>No</Cell>
              <Cell highlight><Check className="mr-1 inline h-4 w-4 text-primary" />Nativo</Cell>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ── B2B ── */}
      <section>
        <Reveal>
          <div className="grid items-center gap-10 rounded-lg border border-border bg-card/60 p-8 backdrop-blur-sm md:grid-cols-2 md:p-12">
            <div className="space-y-4">
              <Badge tone="primary">For fintechs</Badge>
              <h2 className="text-giant">
                El rail de crédito
                <br />
                <span className="font-display italic font-normal text-primary">que LatAm no tenía.</span>
              </h2>
              <p className="text-muted-foreground">
                Los rieles de pago mueven plata que ya existe. Nosotros creamos lo que falta:
                crédito. Cuotas garantizadas por aval cripto, sin bureau, sin banco, sin
                historial. Tu app lo embebe con un SDK — el escrow, el pool de liquidez y la
                reputación on-chain ya están resueltos.
              </p>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                <li><span className="text-primary">→</span> Comprador sin tarjeta ni recibo de sueldo: su cripto es su historial.</li>
                <li><span className="text-primary">→</span> Vendedor cobra al contado vía pool — factoring on-chain al 3%, no al 5% mensual.</li>
                <li><span className="text-primary">→</span> Riesgo crediticio cero para vos: el aval cubre todo antes de mover un peso.</li>
              </ul>
              <div className="flex gap-4 pt-2">
                <Magnetic>
                  <LinkButton variant="outline" href="/docs/api">
                    API reference <ArrowRight className="h-4 w-4" />
                  </LinkButton>
                </Magnetic>
              </div>
            </div>
            <pre className="overflow-x-auto rounded-md border border-border bg-background/80 p-5 font-mono text-xs leading-relaxed text-muted-foreground">
{`const { escrow } = await cec.createOperation({
  buyer, seller, token: USDC,
  principal: 1_000_000000n,      // 1000 USDC
  collateralAmount: 1_100_000000n,
  numInstallments: 4,
  installmentPeriod: 30 * 86400,
  gracePeriod: 2 * 86400,
  activationDeadlineOffset: 7 * 86400,
});
// → contrato vivo. Sin bancos en el medio.`}
            </pre>
          </div>
        </Reveal>
      </section>

      {/* ── Final CTA ── */}
      <section className="py-12 text-center">
        <Reveal>
          <h2 className="text-mega text-balance">
            El futuro no pide
            <br />
            <span className="font-display italic font-normal text-primary">tarjeta.</span>
          </h2>
        </Reveal>
        <Reveal delay={150}>
          <p className="mx-auto mt-6 max-w-md text-muted-foreground">
            Wallet + ETH de Base Sepolia. Cero costo, cero riesgo, cero permiso.
          </p>
        </Reveal>
        <Reveal delay={300}>
          <div className="mt-10 flex justify-center">
            <Magnetic strength={0.4}>
              <LinkButton size="lg" href="/create">
                Empezar ahora <ArrowRight className="h-4 w-4" />
              </LinkButton>
            </Magnetic>
          </div>
        </Reveal>
      </section>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: React.ReactNode; note: string }) {
  return (
    <div className="bg-background/80 p-6 backdrop-blur-sm">
      <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</div>
      <div className="mt-2 font-mono text-3xl font-medium text-foreground">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground/70">{note}</div>
    </div>
  );
}

function ManifestoRow({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <Reveal>
      <div className="group grid gap-3 border-l-2 border-t border-l-transparent border-t-border py-8 transition-all duration-300 hover:border-l-primary hover:bg-card/40 md:grid-cols-[80px_280px_1fr] md:gap-8 md:px-4">
        <span className="font-mono text-sm text-primary">{n}</span>
        <h3 className="text-xl font-semibold tracking-tight transition-transform duration-300 group-hover:translate-x-1">
          {title}
        </h3>
        <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </Reveal>
  );
}

function Cell({
  children,
  head,
  highlight,
  muted,
}: {
  children: React.ReactNode;
  head?: boolean;
  highlight?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={[
        "border-b border-border/60 px-5 py-3",
        head ? "bg-muted/40 font-mono text-[10px] font-medium uppercase tracking-[0.15em] text-muted-foreground" : "",
        highlight ? "bg-primary/5" : "",
        muted ? "text-muted-foreground" : "",
      ].join(" ")}
    >
      {children}
    </div>
  );
}
