import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

export const metadata = { title: "Whitepaper — Avalo" };

export default function WhitepaperPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-14 animate-fade-in">
      <header className="space-y-4">
        <Badge tone="primary">Whitepaper · v0.1 · borrador vivo</Badge>
        <h1 className="text-4xl font-semibold tracking-tight">
          Avalo: crédito P2P garantizado por cripto,{" "}
          <span className="font-display italic font-normal text-primary">sin permiso de nadie.</span>
        </h1>
        <p className="text-lg text-muted-foreground leading-relaxed">
          Un protocolo no-custodial que convierte cripto en aval para compras en cuotas entre
          personas, y un pool de liquidez que convierte esas cuotas en cobro al contado para el
          vendedor. Sin bancos, sin bureau de crédito, sin interés para el comprador.
        </p>
        <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {[
            ["#problema", "1. El problema"],
            ["#mecanismo", "2. El mecanismo"],
            ["#contado", "3. Cobro al contado"],
            ["#economia", "4. Economía"],
            ["#reputacion", "5. Reputación"],
            ["#riesgos", "6. Riesgos"],
            ["#roadmap", "7. Roadmap"],
            ["#posicionamiento", "8. Posicionamiento"],
          ].map(([href, label]) => (
            <a key={href} href={href} className="link-kinetic text-muted-foreground hover:text-foreground">
              {label}
            </a>
          ))}
        </nav>
      </header>

      {/* 1 */}
      <Section id="problema" n="1" title="El problema: LatAm compra en cuotas, pero el crédito no llega a todos">
        <p>
          La cuota es la unidad de consumo de América Latina. Pero el acceso al financiamiento
          depende de tres llaves que millones de personas no tienen: una cuenta bancaria, un
          historial crediticio formal y un empleo registrado.
        </p>
        <ul>
          <li>
            Alrededor de la <strong>mitad del empleo en la región es informal</strong> (OIT):
            sin recibo de sueldo no hay tarjeta, y sin tarjeta no hay cuotas.
          </li>
          <li>
            El financiamiento que sí existe es caro: tarjetas de crédito con costos financieros
            totales que en varios países superan el <strong>100% anual</strong>, y financiación
            revolvente que puede multiplicar el precio de un producto.
          </li>
          <li>
            Entre personas (P2P) directamente <strong>no existe</strong>: nadie le vende una
            notebook en 6 cuotas a un desconocido. El que no tiene crédito formal paga todo al
            contado o no compra.
          </li>
          <li>
            Al mismo tiempo, LatAm está entre las regiones de <strong>mayor adopción cripto del
            mundo</strong> (Argentina, Brasil, México y Venezuela aparecen consistentemente en el
            top global). Millones de personas excluidas del crédito tienen un activo digital que
            el sistema financiero no sabe leer.
          </li>
        </ul>
        <p>
          La tesis de Avalo: <strong>el colateral reemplaza al historial</strong>. No preguntamos
          quién sos, dónde trabajás ni qué dice un bureau. Tu cripto responde por vos. Eso
          convierte a cada holder de cripto de la región — bancarizado o no — en un sujeto de
          crédito instantáneo.
        </p>
      </Section>

      {/* 2 */}
      <Section id="mecanismo" n="2" title="El mecanismo: un contrato, dos firmas, cero confianza ciega">
        <p>
          Cada operación es un smart contract independiente (clon EIP-1167 desplegado por una
          factory) en una L2 de Ethereum con fees de centavos. El ciclo completo:
        </p>
        <ol>
          <li>
            <strong>Acuerdo.</strong> Comprador o vendedor crea la operación: qué se vende (el
            hash de la descripción queda on-chain), precio, número de cuotas, plazo de entrega,
            penalización por default. La otra parte firma — el vendedor con su consentimiento, el
            comprador bloqueando el aval.
          </li>
          <li>
            <strong>Aval bloqueado, cuotas en pausa.</strong> El depósito abre una ventana de
            entrega (típico 7 días, extensible solo por el comprador). Las cuotas{" "}
            <em>no corren</em> hasta que el comprador confirma que recibió el producto.
          </li>
          <li>
            <strong>Entrega.</strong> Tres salidas posibles: (a) el comprador confirma → arranca
            el cronograma; (b) la ventana vence sin confirmación ni disputa → cualquiera cancela
            y el aval vuelve íntegro al comprador — <em>el vendedor que no entrega no cobra</em>;
            (c) el vendedor entregó pero el comprador no confirma → disputa con prueba de entrega
            (hash on-chain) que resuelve un árbitro: si la prueba es válida el vendedor cobra el
            total desde el aval y la wallet del comprador queda marcada on-chain.
          </li>
          <li>
            <strong>Cuotas.</strong> Cada pago viaja directo de la wallet del comprador a la del
            vendedor (o al pool, ver §3). El contrato nunca custodia las cuotas — solo el aval.
          </li>
          <li>
            <strong>Cierre.</strong> Última cuota pagada → el aval vuelve íntegro al comprador,
            en la misma transacción. Default (cuota vencida + gracia) → el contrato liquida del
            aval exactamente la deuda restante más la penalización pactada (0–20%, que va íntegra
            al vendedor o al pool, nunca a Avalo) y devuelve el excedente al comprador.
          </li>
        </ol>
        <h3>Garantías por parte</h3>
        <table>
          <thead>
            <tr><th>Riesgo</th><th>Quién lo corre</th><th>Cómo lo elimina el protocolo</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>&quot;Pago y no me entregan&quot;</td>
              <td>Comprador</td>
              <td>Las cuotas no arrancan sin confirmación de entrega; ventana vencida = refund total automático.</td>
            </tr>
            <tr>
              <td>&quot;Entrego y no me pagan&quot;</td>
              <td>Vendedor</td>
              <td>El aval ya cubre el total antes de entregar; default o disputa ganada cobran desde el aval.</td>
            </tr>
            <tr>
              <td>&quot;Recibe y no confirma&quot;</td>
              <td>Vendedor</td>
              <td>Disputa con prueba + árbitro; el comprador de mala fe pierde y queda marcado on-chain.</td>
            </tr>
            <tr>
              <td>&quot;Dejo de pagar y me arruinan&quot;</td>
              <td>Comprador</td>
              <td>Pérdida acotada matemáticamente: nunca más que el aval. Sin deuda que crece, sin cobranzas.</td>
            </tr>
            <tr>
              <td>&quot;La plataforma se queda con todo&quot;</td>
              <td>Ambos</td>
              <td>No-custodial: no existe función administrativa para tocar fondos. El código es público.</td>
            </tr>
          </tbody>
        </table>
      </Section>

      {/* 3 */}
      <Section id="contado" n="3" title="Cobro al contado: factoring on-chain sin riesgo crediticio">
        <p>
          El vendedor elige cómo cobrar. <strong>Cuota a cuota</strong>: recibe cada pago al
          instante, sin descuento. <strong>Todo al contado</strong>: un pool de liquidez le paga
          el total apenas el comprador confirma la entrega, menos un descuento (~3%), y las
          cuotas pasan a repagar al pool.
        </p>
        <p>
          La observación que hace esto posible: <strong>cuando el pool paga, el crédito ya está
          garantizado</strong>. El aval (≥ 100% del principal, en el mismo token) quedó bloqueado
          en el escrow antes de que el pool mueva un centavo. Si el comprador defaultea, el
          contrato liquida el aval directo al pool. El pool no corre riesgo crediticio — solo
          riesgo de smart contract — y por eso el descuento puede ser de un dígito bajo,
          una sola vez, contra el 2–5% <em>mensual</em> del factoring tradicional de la región.
        </p>
        <h3>Unit economics de una operación tipo</h3>
        <table>
          <thead>
            <tr><th>Parámetro</th><th>Valor</th></tr>
          </thead>
          <tbody>
            <tr><td>Precio del bien (principal)</td><td className="font-mono">1.000 USDC</td></tr>
            <tr><td>Aval del comprador (110%)</td><td className="font-mono">1.100 USDC</td></tr>
            <tr><td>Cronograma</td><td className="font-mono">4 cuotas × 250 USDC, 30 días c/u</td></tr>
            <tr><td>Descuento del vendedor (3%)</td><td className="font-mono">30 USDC — única vez</td></tr>
            <tr><td>El vendedor recibe al confirmar entrega</td><td className="font-mono">970 USDC, día 0</td></tr>
            <tr><td>Comisión de Avalo (1,5% — la misma de ambos modos)</td><td className="font-mono">15 USDC</td></tr>
            <tr><td>Ganancia de los LPs (1,5% — el costo del capital)</td><td className="font-mono">15 USDC</td></tr>
            <tr><td>Capital promedio desplegado por el pool*</td><td className="font-mono">≈ 600 USDC × 120 días</td></tr>
            <tr><td>Rendimiento efectivo del pool*</td><td className="font-mono">≈ 7–9% APY</td></tr>
            <tr><td>Interés que paga el comprador</td><td className="font-mono">0% — siempre</td></tr>
          </tbody>
        </table>
        <p className="text-xs">
          *El capital se recupera cuota a cuota, por eso el promedio desplegado es ~60% del
          principal. El APY efectivo depende de la rotación del pool; el rango asume utilización
          del 60–90%. Con aval en el mismo token, la pérdida esperada por crédito es 0 (la
          liquidación del aval cubre el receivable por construcción).
        </p>
        <p>
          Para los LPs esto es un instrumento nuevo: <strong>yield de dos dígitos respaldado por
          crédito sobre-colateralizado generado por comercio real</strong>, no por especulación
          apalancada. Para el vendedor es factoring 10–20x más barato que cualquier alternativa
          regional. Para el comprador, nada cambia: 0% interés.
        </p>
      </Section>

      {/* 4 */}
      <Section id="economia" n="4" title="Economía del protocolo: cómo gana Avalo">
        <table>
          <thead>
            <tr><th>Fuente</th><th>Quién paga</th><th>Cuánto</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>Comisión del vendedor (ambos modos)</td>
              <td>Vendedor (descontada de lo que recibe)</td>
              <td className="font-mono">1,5% del precio hoy → 3% a 0,5% por afinidad</td>
            </tr>
            <tr>
              <td>Costo del capital (solo modo al contado)</td>
              <td>Vendedor — es la otra mitad del descuento del 3%</td>
              <td className="font-mono">1,5% → íntegro a los LPs del pool, no a Avalo</td>
            </tr>
            <tr>
              <td>API B2B</td>
              <td>Fintechs integradoras</td>
              <td className="font-mono">fee por operación + revenue share, por volumen</td>
            </tr>
            <tr>
              <td>Yield del aval (roadmap)</td>
              <td>Nadie — rendimiento del capital ocioso</td>
              <td className="font-mono">spread sobre el staking del aval</td>
            </tr>
          </tbody>
        </table>
        <h3>Por qué existe la penalización (y por qué es fija)</h3>
        <p>
          Con aval en el mismo token que las cuotas, una penalización de 0% tiene una consecuencia
          sutil: <strong>defaultear cuesta exactamente lo mismo que pagar</strong> — el contrato
          liquida del aval lo que faltaba y listo. Las cuotas serían teatro: todo comprador
          racional dejaría de pagar. La penalización (10%, estándar del protocolo) es lo que
          convierte el cronograma en un compromiso real. No la elige el vendedor — un término
          punitivo negociable invita al abuso — y va al vendedor, nunca a Avalo: la plataforma no
          lucra con el fracaso de sus usuarios. De acá sale también la regla del aval mínimo:{" "}
          <strong>aval ≥ 100% + penalización</strong> (110% con el estándar), para que la
          liquidación siempre cubra deuda y penalización sin tocar el resto.
        </p>
        <h3>Sobre el yield: dónde está y cuándo lo cobramos</h3>
        <p>
          Hoy Avalo gana únicamente el 1,5% del vendedor — ni performance fee del pool, ni yield
          del aval. Es deliberado: primero liquidez y confianza, después extracción. Las líneas de
          yield del roadmap: (1) el <strong>aval bloqueado</strong> depositado en protocolos
          blue-chip mientras dura el contrato — split comprador/Avalo, la promesa &quot;te pagan
          por comprar en cuotas&quot; y nuestra fuente invisible; (2) la{" "}
          <strong>liquidez ociosa del pool</strong> a money markets entre operaciones, subiendo el
          APY base de los LPs; (3) un <strong>performance fee</strong> (10–20% del rendimiento de
          LPs) cuando el pool tenga demanda probada. Cada una se activa solo post-auditoría y con
          el riesgo acotado: el yield nunca puede comprometer la garantía.
        </p>
        <p>Dos reglas de diseño que no se negocian:</p>
        <ul>
          <li>
            <strong>El comprador no paga interés. Nunca.</strong> Es la línea roja del producto y
            lo que lo diferencia de todo el crédito al consumo de la región.
          </li>
          <li>
            <strong>Avalo no gana con los defaults.</strong> Las penalizaciones van íntegras al
            vendedor o al pool. Una plataforma que lucra con el fracaso de sus usuarios tiene un
            incentivo perverso; lo eliminamos por contrato.
          </li>
        </ul>
      </Section>

      {/* 5 */}
      <Section id="reputacion" n="5" title="Reputación: el bureau que LatAm nunca tuvo">
        <p>
          Cada operación emite eventos públicos e inmutables: contratos completados sin
          incidentes, disputas ganadas y perdidas, defaults. Sobre eso se construye el{" "}
          <strong>sistema de afinidad</strong>: el fee del vendedor baja de 3% a 0,5% con
          historial limpio, y la wallet que pierde una disputa por mala fe queda excluida de la
          plataforma.
        </p>
        <p>
          A escala, esto es un <strong>bureau de crédito descentralizado</strong>, portable y
          verificable por cualquiera — construido por primera vez sobre comportamiento real de
          pago de gente que el sistema formal nunca midió. Es el activo de datos del protocolo y
          una de sus barreras de entrada más profundas.
        </p>
      </Section>

      {/* 6 */}
      <Section id="riesgos" n="6" title="Riesgos, dichos de frente">
        <table>
          <thead>
            <tr><th>Riesgo</th><th>Estado / mitigación</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>Bugs de smart contract</td>
              <td>35 tests automatizados hoy; auditoría externa obligatoria antes de mainnet; bug bounty planificado. Es el riesgo principal del sistema.</td>
            </tr>
            <tr>
              <td>Volatilidad del aval (BTC/ETH)</td>
              <td>Hoy no existe: MVP solo USDC. Al sumar aval volátil: oráculo de precios, sobre-colateralización por volatilidad del activo, margin calls y liquidación parcial.</td>
            </tr>
            <tr>
              <td>Liquidez del pool insuficiente</td>
              <td>La operación al contado requiere liquidez idle al confirmar; la UI lo valida antes de ofrecer el modo. El modo directo nunca depende del pool.</td>
            </tr>
            <tr>
              <td>Centralización del árbitro</td>
              <td>MVP: árbitro de la plataforma, solo actúa en disputas de entrega y nunca puede tocar fondos fuera de las dos salidas pactadas. Roadmap: panel de árbitros independientes / arbitraje descentralizado.</td>
            </tr>
            <tr>
              <td>Regulatorio</td>
              <td>El protocolo es no-custodial y no origina crédito con balance propio. El on/off-ramp fiat queda en partners regulados. Estructura legal definida antes de mainnet.</td>
            </tr>
            <tr>
              <td>El bien físico no existe / llega roto</td>
              <td>Mitigado por el flujo de entrega + disputa con prueba. El protocolo no puede verificar calidad — eso sigue siendo el espacio de confianza entre partes, igual que en cualquier compra P2P, pero con el dinero protegido.</td>
            </tr>
          </tbody>
        </table>
      </Section>

      {/* 7 */}
      <Section id="roadmap" n="7" title="Roadmap">
        <table>
          <thead>
            <tr><th>Fase</th><th>Qué entrega</th><th>Métrica de éxito</th></tr>
          </thead>
          <tbody>
            <tr>
              <td className="font-mono">F0 · hoy</td>
              <td>Protocolo completo en testnet: escrow con flujo de entrega y disputas, pool de liquidez, ambos modos de cobro, app, SDK, indexer.</td>
              <td className="font-mono">35 tests verdes ✓</td>
            </tr>
            <tr>
              <td className="font-mono">F1 · +1-2 meses</td>
              <td>Validación: 20+ operaciones reales en testnet con usuarios de verdad; 20 entrevistas (compradores cripto + vendedores P2P); modelo financiero afinado.</td>
              <td className="font-mono">NPS &gt; 50, retorno de uso</td>
            </tr>
            <tr>
              <td className="font-mono">F2 · +3-5 meses</td>
              <td>Auditoría externa + mainnet en L2 con USDC. Pool abierto con cap inicial. Afinidad v1 (fees dinámicos).</td>
              <td className="font-mono">USD 100k TVL pool, 0 incidentes</td>
            </tr>
            <tr>
              <td className="font-mono">F3 · +6-9 meses</td>
              <td>Aval volátil (BTC/ETH vía oráculo) — el producto completo: comprá sin vender tu cripto. Onboarding sin fricción (wallet embebida, social login).</td>
              <td className="font-mono">1.000 operaciones/mes</td>
            </tr>
            <tr>
              <td className="font-mono">F4 · +9-12 meses</td>
              <td>API B2B GA: cualquier fintech de la región embebe cuotas con aval. Sandbox, webhooks, dashboard, revenue share.</td>
              <td className="font-mono">3 fintechs integradas</td>
            </tr>
            <tr>
              <td className="font-mono">F5 · +12-18 meses</td>
              <td>Multichain, yield del aval (staking mientras está bloqueado — te pagan por comprar en cuotas), arbitraje descentralizado, bureau de reputación como producto.</td>
              <td className="font-mono">USD 10M originados</td>
            </tr>
          </tbody>
        </table>
      </Section>

      {/* 8 */}
      <Section id="posicionamiento" n="8" title="Posicionamiento: qué es Avalo y qué no es">
        <p>
          La infraestructura cripto de LatAm resolvió el <em>movimiento</em> del dinero: on/off
          ramps, pagos con stablecoins, custodia, conversión. Todas esas piezas mueven plata que
          ya existe. <strong>Ninguna crea crédito.</strong>
        </p>
        <p>
          Avalo es la capa que falta: un <strong>riel de originación de crédito</strong> que no
          necesita licencia bancaria (no-custodial), no necesita balance propio (el capital es del
          pool y el riesgo lo elimina el colateral) y no necesita bureau (el aval reemplaza al
          historial). Para las fintechs de la región no somos competencia — somos el producto
          nuevo que pueden ofrecer arriba de los rieles que ya usan.
        </p>
        <ul>
          <li><strong>No somos</strong> un exchange, ni un ramp, ni una billetera, ni un marketplace.</li>
          <li><strong>No custodiamos</strong> fondos ni originamos crédito con balance propio.</li>
          <li>
            <strong>Somos</strong> el protocolo donde el crédito P2P de LatAm se origina, se
            garantiza y construye reputación — para usuarios finales hoy, embebido en cada
            fintech de la región mañana.
          </li>
        </ul>
        <p className="font-display italic text-xl text-primary">Tu cripto te avala.</p>
      </Section>

      <footer className="border-t border-border pt-6 text-xs text-muted-foreground">
        Borrador vivo — los números de mercado son estimaciones de fuentes públicas (OIT, Banco
        Mundial, índices de adopción cripto) y los de protocolo surgen del código en testnet.
        Nada de esto es asesoramiento financiero. Código abierto, MIT.
      </footer>
    </article>
  );
}

function Section({ id, n, title, children }: { id: string; n: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-4">
      <h2 className="text-2xl font-semibold tracking-tight">
        <span className="mr-2 font-mono text-base text-primary">{n}.</span>
        {title}
      </h2>
      <div className="wp-body space-y-4 text-sm leading-relaxed text-muted-foreground [&_strong]:text-foreground [&_em]:text-foreground/90 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-foreground [&_h3]:pt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-2 [&_table]:w-full [&_table]:text-left [&_table]:border-collapse [&_th]:border-b [&_th]:border-border [&_th]:py-2 [&_th]:pr-4 [&_th]:font-medium [&_th]:text-foreground [&_th]:text-xs [&_th]:uppercase [&_th]:tracking-wider [&_td]:border-b [&_td]:border-border/50 [&_td]:py-2.5 [&_td]:pr-4 [&_td]:align-top">
        {children}
      </div>
    </section>
  );
}
