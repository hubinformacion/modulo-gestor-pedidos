import type { ReactNode } from "react";

const paper = "var(--background)";
const ink = "var(--foreground)";
const muted = "var(--muted-foreground)";
const rule = "var(--border)";
const surface = "var(--muted)";
const accent = "var(--primary)";
const tint = "var(--secondary)";
const canvasWidth = 960;
const mono = "ui-monospace, monospace";

type ArrowTone = "normal" | "accent" | "notice";

function DiagramCanvas({
  id,
  title,
  description,
  height,
  children,
}: {
  id: string;
  title: string;
  description: string;
  height: number;
  children: ReactNode;
}) {
  return (
    <svg
      role="img"
      aria-labelledby={`${id}-title ${id}-desc`}
      viewBox={`0 0 ${canvasWidth} ${height}`}
      width={canvasWidth}
      height={height}
      className="block h-auto w-full min-w-[960px] print:min-w-0"
      fontFamily="var(--font-sans)"
    >
      <title id={`${id}-title`}>{title}</title>
      <desc id={`${id}-desc`}>{description}</desc>
      <defs>
        <marker id={`${id}-arrow-normal`} markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <path d="M0 0L8 3L0 6Z" fill={muted} />
        </marker>
        <marker id={`${id}-arrow-accent`} markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <path d="M0 0L8 3L0 6Z" fill={accent} />
        </marker>
        <marker id={`${id}-arrow-notice`} markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
          <path d="M0 0L7 3L0 6" fill="none" stroke={accent} strokeWidth="1.2" />
        </marker>
      </defs>
      <rect width={canvasWidth} height={height} fill={paper} />
      {children}
    </svg>
  );
}

function Arrow({
  id,
  path,
  tone = "normal",
  dashed = false,
}: {
  id: string;
  path: string;
  tone?: ArrowTone;
  dashed?: boolean;
}) {
  return (
    <path
      d={path}
      fill="none"
      stroke={tone === "normal" ? muted : accent}
      strokeWidth="1.5"
      strokeDasharray={dashed ? "5 4" : undefined}
      markerEnd={`url(#${id}-arrow-${tone})`}
    />
  );
}

function ArrowLabel({
  x,
  y,
  width,
  accentLabel = false,
  children,
}: {
  x: number;
  y: number;
  width: number;
  accentLabel?: boolean;
  children: string;
}) {
  return (
    <g>
      <rect x={x - width / 2} y={y - 10} width={width} height="14" rx="2" fill={paper} />
      <text
        x={x}
        y={y}
        textAnchor="middle"
        fontFamily={mono}
        fontSize="11"
        fontWeight="600"
        fill={accentLabel ? accent : muted}
      >
        {children}
      </text>
    </g>
  );
}

function Node({
  x,
  y,
  width,
  height = 64,
  title,
  subtitle,
  focal = false,
  dashed = false,
}: {
  x: number;
  y: number;
  width: number;
  height?: number;
  title: string;
  subtitle?: string;
  focal?: boolean;
  dashed?: boolean;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx="6"
        fill={focal ? tint : paper}
        stroke={focal ? accent : rule}
        strokeWidth={focal ? "1.5" : "1"}
        strokeDasharray={dashed ? "5 4" : undefined}
      />
      <text
        x={x + width / 2}
        y={y + height / 2 + (subtitle ? -3 : 5)}
        textAnchor="middle"
        fontSize="16"
        fontWeight="650"
        fill={focal ? accent : ink}
      >
        {title}
      </text>
      {subtitle ? (
        <text x={x + width / 2} y={y + height / 2 + 17} textAnchor="middle" fontSize="13" fill={muted}>
          {subtitle}
        </text>
      ) : null}
    </g>
  );
}

const architectureId = "fec-architecture";

export function ArchitectureGraphic() {
  return (
    <DiagramCanvas
      id={architectureId}
      title="Mapa de arquitectura del Gestor Editorial"
      height={376}
      description="WordPress incrusta compra y seguimiento. El personal entra al Gestor con Google. La aplicación Next.js en Vercel accede a Neon PostgreSQL, Google Workspace y al proveedor institucional de correo cuando está configurado."
    >
      <g stroke={rule} strokeWidth="1" strokeDasharray="5 4" fill={surface}>
        <rect x="24" y="24" width="208" height="328" rx="8" />
        <rect x="332" y="24" width="240" height="328" rx="8" />
        <rect x="672" y="24" width="264" height="328" rx="8" />
      </g>
      <g fontFamily={mono} fontSize="11" fontWeight="600" letterSpacing="1" fill={muted}>
        <text x="40" y="49">
          ENTRADAS
        </text>
        <text x="348" y="49">
          APLICACIÓN
        </text>
        <text x="688" y="49">
          DATOS E INTEGRACIONES
        </text>
      </g>

      <Arrow id={architectureId} path="M216 120 H276 Q284 120 284 128 V152 Q284 160 292 160 H348" />
      <Arrow id={architectureId} path="M216 272 H276 Q284 272 284 264 V240 Q284 232 292 232 H348" />
      <Arrow id={architectureId} path="M556 152 H616 Q624 152 624 144 V108 Q624 100 632 100 H688" />
      <Arrow id={architectureId} path="M556 204 H688" />
      <Arrow id={architectureId} path="M556 256 H616 Q624 256 624 264 V292 Q624 300 632 300 H688" dashed />

      <ArrowLabel x={252} y={106} width={60}>
        IFRAME
      </ArrowLabel>
      <ArrowLabel x={252} y={258} width={60}>
        SESIÓN
      </ArrowLabel>
      <ArrowLabel x={588} y={138} width={40}>
        SQL
      </ArrowLabel>
      <ArrowLabel x={622} y={190} width={40}>
        API
      </ArrowLabel>
      <ArrowLabel x={592} y={242} width={64}>
        AVISOS
      </ArrowLabel>

      <Node x={40} y={88} width={176} title="WordPress" subtitle="Compra y seguimiento" />
      <Node x={40} y={240} width={176} title="Panel privado" subtitle="Gestores y administración" />
      <g>
        <rect x="348" y="104" width="208" height="184" rx="8" fill={tint} stroke={accent} strokeWidth="1.5" />
        <text x="364" y="144" fontSize="20" fontWeight="650" fill={accent}>
          Gestor Editorial
        </text>
        <text x="364" y="170" fontSize="14" fill={ink}>
          Next.js en Vercel
        </text>
        <path d="M364 190 H540" stroke={rule} />
        <text x="364" y="216" fontSize="13" fill={ink}>
          Rutas y acciones autorizadas
        </text>
        <text x="364" y="242" fontSize="13" fill={muted}>
          Pedidos, catálogo, descuentos,
        </text>
        <text x="364" y="262" fontSize="13" fill={muted}>
          accesos, ajustes y reportes
        </text>
      </g>
      <Node x={688} y={68} width={232} title="Neon PostgreSQL" subtitle="Pedidos, stock y auditoría" />
      <Node x={688} y={172} width={232} title="Google Workspace" subtitle="OAuth, Drive y Gmail" />
      <Node x={688} y={268} width={232} title="Correo institucional" subtitle="Proveedor alternativo" dashed />
    </DiagramCanvas>
  );
}

const orderId = "fec-order-flow";

export function OrderStatesGraphic() {
  return (
    <DiagramCanvas
      id={orderId}
      title="Estados del pedido"
      height={376}
      description="La compra registrada queda pendiente de pago. Un pago observado puede volver a revisión con otro comprobante. Al validar todos los pagos requeridos, el pedido pasa a distribución. El pedido gratuito entra directamente a distribución. Desde distribución pasa a despachado y finalmente a entregado. La cancelación y la anulación se permiten solo en estados previos al despacho, según el actor y el pago."
    >
      <Arrow id={orderId} path="M80 140 V72" />
      <Arrow id={orderId} path="M152 72 V140" dashed />
      <Arrow id={orderId} path="M358 72 V140" />
      <Arrow id={orderId} path="M192 172 H280" tone="accent" />
      <Arrow id={orderId} path="M436 172 H520" />
      <Arrow id={orderId} path="M664 172 H760" />
      <Arrow id={orderId} path="M114 204 V306 Q114 314 122 314 H216" dashed />
      <Arrow id={orderId} path="M358 204 V292" dashed />

      <ArrowLabel x={44} y={112} width={56}>
        OBSERVA
      </ArrowLabel>
      <ArrowLabel x={204} y={112} width={88}>
        REINTENTO
      </ArrowLabel>
      <ArrowLabel x={422} y={112} width={112}>
        SIN DEPÓSITO
      </ArrowLabel>
      <ArrowLabel x={236} y={158} width={72} accentLabel>
        VALIDADO
      </ArrowLabel>
      <ArrowLabel x={478} y={158} width={72}>
        DESPACHO
      </ArrowLabel>
      <ArrowLabel x={712} y={158} width={72}>
        ENTREGA
      </ArrowLabel>
      <ArrowLabel x={166} y={300} width={84}>
        CANCELACIÓN
      </ArrowLabel>
      <ArrowLabel x={408} y={252} width={84}>
        ANULACIÓN
      </ArrowLabel>

      <Node x={36} y={16} width={156} height={56} title="Pago observado" subtitle="Revisión por sello" dashed />
      <Node x={272} y={16} width={172} height={56} title="Pedido gratuito" subtitle="Registro interno · S/ 0.00" />
      <Node x={36} y={140} width={156} title="Pendiente de pago" subtitle="Compra registrada" />
      <Node x={280} y={140} width={156} title="En distribución" subtitle="Preparación del pedido" focal />
      <Node x={520} y={140} width={144} title="Despachado" subtitle="Envío o recojo" />
      <Node x={760} y={140} width={164} title="Entregado" subtitle="Cierre del pedido" />
      <Node x={216} y={292} width={180} height={60} title="Cancelado" subtitle="Stock restituido" dashed />
    </DiagramCanvas>
  );
}

const treasuryId = "fec-treasury-sequence";
const actors = [
  { x: 140, title: "Comprador", subtitle: "Seguimiento del pedido" },
  { x: 480, title: "Fondo Editorial", subtitle: "Gestor Editorial y Gmail" },
  { x: 820, title: "Tesorería Recaudación", subtitle: "Emisión por correo" },
];

export function TreasurySequenceGraphic() {
  return (
    <DiagramCanvas
      id={treasuryId}
      title="Secuencia de emisión de boleta o factura"
      height={376}
      description="Fondo Editorial solicita a Tesorería la emisión por correo para cada sello aplicable. Tesorería emite el comprobante y responde con su número. Fondo Editorial registra el número en Pagos. Cuando están completos los números que requiere el pedido, el sistema los comunica al comprador."
    >
      {actors.map(({ x, title }) => (
        <line key={title} x1={x} y1="88" x2={x} y2="352" stroke={rule} strokeWidth="1" strokeDasharray="4 4" />
      ))}
      <Arrow id={treasuryId} path="M480 132 H820" />
      <Arrow id={treasuryId} path="M820 192 H480" dashed />
      <Arrow id={treasuryId} path="M480 244 H584 Q592 244 592 252 V260 Q592 268 584 268 H480" />
      <Arrow id={treasuryId} path="M480 324 H140" tone="notice" dashed />

      <ArrowLabel x={650} y={118} width={92}>
        SOLICITUD
      </ArrowLabel>
      <ArrowLabel x={650} y={178} width={120}>
        NÚMERO FISCAL
      </ArrowLabel>
      <ArrowLabel x={538} y={230} width={84}>
        REGISTRO
      </ArrowLabel>
      <ArrowLabel x={310} y={310} width={112} accentLabel>
        AVISO FISCAL
      </ArrowLabel>

      {actors.map(({ x, title, subtitle }) => (
        <Node key={title} x={x - 104} y={24} width={208} title={title} subtitle={subtitle} />
      ))}
    </DiagramCanvas>
  );
}
