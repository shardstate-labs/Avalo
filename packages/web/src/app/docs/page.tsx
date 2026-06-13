import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/LinkButton";
import { ArrowRight, Lock, Coins, ShieldCheck, AlertTriangle, Clock, Check } from "@/components/Icons";

export const metadata = { title: "Docs — Avalo" };

export default function DocsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-12 animate-fade-in">
      <header className="space-y-3">
        <Badge tone="accent">Documentación</Badge>
        <h1 className="text-4xl font-semibold tracking-tight">Cómo funciona Avalo</h1>
        <p className="text-muted-foreground text-lg">
          Una operación Avalo es un smart contract entre dos wallets. Esto es todo lo que pasa
          desde que se crea hasta que se cierra.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">El ciclo de vida</h2>
        <div className="space-y-3">
          <Stage
            icon={<Clock className="h-4 w-4" />}
            state="Pending"
            tone="warning"
            body="Cualquiera de las dos partes crea la operación. La otra debe firmar: el vendedor con su consentimiento explícito (si la creó el comprador), el comprador depositando el aval. Cualquiera puede cancelar antes de activarse."
          />
          <Stage
            icon={<Clock className="h-4 w-4" />}
            state="Awaiting delivery"
            tone="warning"
            body="Aval bloqueado. El vendedor tiene un plazo (típico 7 días, extensible por el comprador) para entregar el producto. Las cuotas NO corren todavía. Si el plazo vence sin confirmación ni disputa, cualquiera puede cancelar y el aval vuelve íntegro al comprador — el vendedor que no entrega no cobra."
          />
          <Stage
            icon={<Lock className="h-4 w-4" />}
            state="Active"
            tone="primary"
            body="El comprador confirmó que recibió el producto. Recién ahí arranca el cronograma. Cada cuota va directo del comprador al vendedor (menos el fee) — el contrato nunca retiene las cuotas."
          />
          <Stage
            icon={<Check className="h-4 w-4" />}
            state="Completed"
            tone="success"
            body="Última cuota pagada. El contrato devuelve el aval íntegro al comprador en la misma transacción. Fin."
          />
          <Stage
            icon={<AlertTriangle className="h-4 w-4" />}
            state="Disputed"
            tone="destructive"
            body="El vendedor entregó pero el comprador no confirma. El vendedor presenta prueba de entrega (tracking, recibo firmado) — el hash queda on-chain — y un árbitro resuelve: prueba válida → el vendedor cobra el total desde el aval y el comprador pierde acceso a la plataforma (su wallet queda marcada on-chain); prueba inválida → refund completo al comprador."
          />
          <Stage
            icon={<AlertTriangle className="h-4 w-4" />}
            state="Defaulted → Settled"
            tone="destructive"
            body="Cuota vencida + gracia sin pago: cualquiera dispara el default. El vendedor cobra lo que faltaba más la penalización pactada, desde el aval; el excedente vuelve al comprador. Nadie pierde más de lo pactado."
          />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">El modelo: de dónde sale la plata</h2>
        <Card className="p-6 space-y-4 text-sm text-muted-foreground leading-relaxed">
          <p>
            <strong className="text-foreground">El vendedor elige cómo cobrar.</strong>{" "}
            <em>Cuota a cuota</em>: recibe el neto de cada pago al instante, sin descuento.{" "}
            <em>Todo al contado</em>: el pool de liquidez le paga el total apenas el comprador
            confirma la entrega, menos un descuento (~3%). Las cuotas del comprador pasan a
            repagar al pool.
          </p>
          <p>
            <strong className="text-foreground">¿Por qué el descuento puede ser tan bajo?</strong>{" "}
            Porque el crédito ya está garantizado <em>antes</em> de que el pool ponga un peso: el
            aval del comprador está bloqueado en el escrow y cubre el total. Si el comprador
            defaultea, el contrato liquida el aval directo al pool. El pool no corre riesgo
            crediticio — por eso no necesita cobrar como un prestamista. El factoring tradicional
            en LatAm cobra 2–5% <em>por mes</em>; acá es ~3% una sola vez.
          </p>
          <p>
            <strong className="text-foreground">¿Quién pone la liquidez?</strong> Cualquiera.
            El pool es abierto: depositás USDC, recibís shares, y los descuentos de cada operación
            acrecientan tu posición. Es yield respaldado por crédito sobre-colateralizado en el
            mismo token — el perfil de riesgo más conservador de DeFi, generado por comercio real,
            no por especulación.
          </p>
          <p>
            <strong className="text-foreground">¿Y Avalo?</strong> Cobra 1,5% del precio al
            vendedor, igual en los dos modos — en cuotas se descuenta de cada pago; al contado es
            la mitad del descuento del 3% (la otra mitad es el rendimiento de los LPs). Más fees
            B2B por el uso de la API. El comprador no paga interés en ningún modo, nunca — esa es
            la línea roja del producto.
          </p>
        </Card>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight">Preguntas frecuentes</h2>
        <Faq q="¿Quién custodia mi cripto?" a="Nadie. El aval queda en un smart contract no-custodial desplegado por operación. Ni Avalo ni el vendedor pueden tocarlo fuera de las reglas del contrato. El código es público y verificable on-chain." />
        <Faq q="¿Qué pasa si dejo de pagar?" a="El contrato liquida del aval solo lo que faltaba pagar (más el fee). El excedente vuelve a tu wallet automáticamente. No hay embargos, no hay veraz, no hay deuda que crezca." />
        <Faq q="¿El vendedor puede estafarme?" a="No cobra si no entrega. Tu aval queda bloqueado pero las cuotas no arrancan hasta que VOS confirmás que recibiste el producto. Si el vendedor no entrega dentro del plazo, el contrato se cancela solo y recuperás todo. Y al revés: si recibís y no confirmás de mala fe, el vendedor disputa con prueba de entrega, el árbitro resuelve, cobra desde tu aval y tu wallet queda marcada — afuera de la plataforma." />
        <Faq q="¿Cuánto cuesta?" a="Fee de plataforma sobre cada cuota (1.5% flat en testnet). En mainnet: sistema de afinidad de 3% bajando a 0.5% según historial. El comprador no paga interés: paga el precio pactado dividido en cuotas." />
        <Faq q="¿Qué tokens puedo usar?" a="MVP: USDC (aval y cuotas en el mismo token). Roadmap: BTC, ETH, SOL, BNB y los demás activos de mayor capitalización como aval, con oráculo de precios Chainlink." />
        <Faq q="¿Qué cambia poner 100% o 150% de aval?" a="Con aval en USDC, casi nada — el MVP en stablecoin existe para probar los rieles del mecanismo. La diferencia aparece con aval volátil (BTC/ETH): si el precio del activo cae mientras pagás, el margen extra (110-150%) absorbe la caída sin liquidarte. A más volátil el activo, más margen exige el protocolo. Con stablecoin el margen solo cubre la penalización por default." />
        <Faq q="¿Hay penalización si dejo de pagar?" a="Sí: 10% sobre la deuda restante, estándar del protocolo — fija para todos, nadie la negocia ni puede abusar de ella. ¿Por qué existe? Con aval en el mismo token, sin penalización defaultear costaría exactamente lo mismo que pagar — las cuotas serían teatro. El 10% es lo que hace que tu compromiso sea real. Va íntegra al vendedor, nunca a Avalo. Y nunca perdés más que el aval: por eso el aval mínimo es 110% (100% + la penalización), para que todo cierre sin sorpresas." />
        <Faq q="¿Por qué Base y no otra blockchain?" a="Base es la L2 de Coinbase sobre Ethereum: fees de centavos, USDC nativo, el ecosistema EVM completo (Solidity, wallets, infra), y el respaldo del exchange más mainstream del mundo — clave para onboarding de gente no-cripto. Ethereum mainnet cobra fees imposibles para cuotas de $250. Solana es barata pero no-EVM (otro stack completo). BNB es barata pero con menos confianza institucional. Base Sepolia es simplemente el testnet de Base: gratis para probar. El diseño con factory + clones es portable a cualquier EVM (Arbitrum, Optimism, Polygon) — multichain está en el roadmap." />
        <Faq q="¿Cómo cobra el vendedor: cuotas o todo junto?" a="Elige al crear la operación. Cuota a cuota: recibe el neto de cada pago al instante en que el comprador paga, sin descuento. Todo al contado: el pool de liquidez le transfiere el total apenas el comprador confirma la entrega, menos ~3% de descuento — única vez. Las cuotas del comprador pasan a repagar al pool. Para referencia: el factoring tradicional en la región cobra 2–5% POR MES." />
        <Faq q="¿De dónde sale la plata del 'todo al contado'?" a="De un pool de liquidez abierto: cualquiera deposita USDC y recibe shares. El pool adelanta el pago al vendedor y cobra las cuotas del comprador. Como el aval ya está bloqueado y cubre el total ANTES de que el pool ponga un peso, el pool no corre riesgo crediticio — si el comprador defaultea, el contrato liquida el aval directo al pool. El descuento del vendedor es la ganancia de los LPs (menos el share de Avalo)." />
        <Faq q="¿Qué gano si pongo liquidez en el pool?" a="La mitad del descuento de cada operación al contado (1,5% del principal) acrecienta el valor de tus shares. Con el capital rotando en ciclos de ~60 días promedio: ~7–9% APY efectivo en USDC, respaldado por crédito sobre-colateralizado en el mismo token — pérdida esperada por crédito: cero por construcción. Retirás cuando quieras de la liquidez no desplegada; lo desplegado se libera a medida que entran las cuotas. Riesgo real: smart contract (por eso auditoría antes de mainnet)." />
        <Faq q="¿Cómo gana plata Avalo?" a="La comisión de Avalo es 1,5% del precio y la paga el vendedor — siempre, en los dos modos. En cuotas: 1,5% descontado de cada cuota. Al contado: el descuento total del vendedor es 3% — 1,5% es la comisión de Avalo y 1,5% es el costo del capital, que va a los LPs del pool. Más fees B2B a las fintechs que integren la API. Dos cosas que NO hacemos: cobrarle interés al comprador (nunca) y ganar con los defaults (las penalizaciones van al vendedor o al pool, jamás a Avalo)." />
        <Faq q="¿Qué hace distinto a Avalo de las infraestructuras cripto que ya existen?" a="La infraestructura actual de la región mueve dinero que ya existe: rampas de entrada/salida, pagos con stablecoins, custodia, conversión. Avalo hace algo que ninguna pieza de ese stack hace: CREA crédito. Originamos financiamiento nuevo sin licencia bancaria (no-custodial), sin balance propio (el capital es del pool y el colateral elimina el riesgo) y sin bureau (el aval reemplaza al historial). Para las fintechs no somos competencia: somos el producto de crédito que pueden ofrecer arriba de los rieles que ya usan." />
        <Faq q="¿Esto es legal?" a="El protocolo es no-custodial: nadie en Avalo puede tocar fondos, no captamos depósitos del público en cuentas propias ni originamos crédito con balance propio — el contrato coordina acuerdos entre partes. La conversión a moneda local (on/off-ramp) queda en partners regulados de cada país. La estructura legal definitiva (jurisdicción, entidad, términos) se cierra antes de mainnet, con asesoramiento específico por país. Hoy todo corre en testnet sin valor económico." />
        <Faq q="¿Qué pasa si el pool no tiene liquidez cuando confirmo la entrega?" a="La confirmación en modo al contado requiere liquidez disponible en ese momento; si no la hay, la transacción falla y se puede reintentar. La app valida la liquidez del pool antes de dejarte crear una operación al contado. El modo cuota a cuota nunca depende del pool." />
        <Faq q="¿Quién es el árbitro de las disputas y cuánto poder tiene?" a="En el MVP, una dirección operada por Avalo. Su poder está acotado por contrato: solo actúa si el vendedor abrió una disputa de entrega, y solo puede elegir entre dos salidas pactadas (pagar al vendedor desde el aval o devolver todo al comprador). No puede tocar fondos en ningún otro estado ni quedarse con nada. Roadmap: panel de árbitros independientes y arbitraje descentralizado para montos altos." />
        <Faq q="¿Dónde leo el detalle completo con números?" a="En el whitepaper: mecanismo completo, unit economics del pool, modelo de ingresos, riesgos con sus mitigaciones y roadmap por fases con métricas. Está en /whitepaper y es un borrador vivo que evoluciona con el protocolo." />
      </section>

      <section className="rounded-xl border border-primary/30 bg-primary/5 p-6 space-y-2">
        <h2 className="text-lg font-semibold">Whitepaper</h2>
        <p className="text-sm text-muted-foreground">
          El documento completo: problema, mecanismo, factoring on-chain, economía, reputación,
          riesgos y roadmap con métricas.
        </p>
        <a href="/whitepaper" className="link-kinetic text-sm text-primary">Leer el whitepaper →</a>
      </section>

      <section className="rounded-xl border border-border bg-card/40 p-6 space-y-3">
        <CardTitle className="text-lg">¿Sos developer?</CardTitle>
        <CardDescription className="text-sm">
          SDK TypeScript, contratos verificados y API REST para integrar cuotas con aval cripto en tu producto.
        </CardDescription>
        <LinkButton variant="outline" size="sm" href="/docs/api">
          API reference <ArrowRight className="h-4 w-4" />
        </LinkButton>
      </section>
    </div>
  );
}

function Stage({
  icon,
  state,
  tone,
  body,
}: {
  icon: React.ReactNode;
  state: string;
  tone: "primary" | "success" | "warning" | "destructive";
  body: string;
}) {
  return (
    <Card className="p-5 flex gap-4">
      <div className="flex-shrink-0 pt-0.5">
        <Badge tone={tone}>{icon} {state}</Badge>
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed">{body}</p>
    </Card>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  return (
    <details className="group rounded-lg border border-border bg-card/40 px-5 py-4">
      <summary className="cursor-pointer text-sm font-medium list-none flex items-center justify-between">
        {q}
        <span className="text-muted-foreground transition-transform group-open:rotate-90">›</span>
      </summary>
      <p className="mt-3 text-sm text-muted-foreground leading-relaxed">{a}</p>
    </details>
  );
}
