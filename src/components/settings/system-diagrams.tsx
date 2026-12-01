import { ArrowDown, Database, PanelTop, Server } from "lucide-react";
import { SettingsSection } from "./settings-page";

const architecture = [
  {
    title: "Canales de acceso",
    Icon: PanelTop,
    entries: [
      ["Portal en WordPress", "Incrusta la compra y el seguimiento. Cada comprador consulta su pedido con un enlace privado."],
      ["Panel del Gestor", "Los gestores y la cuenta administradora ingresan con Google desde el panel privado."],
    ],
  },
  {
    title: "Gestor Editorial",
    Icon: Server,
    entries: [
      ["Aplicación Next.js en Vercel", "Las rutas y acciones reciben las solicitudes y comprueban la autorización."],
      ["Módulos de negocio", "Pedidos, catálogo, descuentos, accesos, configuración y reportes separan reglas, operaciones y persistencia."],
    ],
  },
  {
    title: "Datos e integraciones",
    Icon: Database,
    entries: [
      ["PostgreSQL en Neon", "Guarda pedidos, inventario, accesos, configuración y la auditoría de correos."],
      ["Google Workspace", "Google OAuth identifica al personal. Drive guarda los archivos privados y Gmail comunica la emisión a Tesorería."],
      ["Correo operativo", "Los demás avisos pueden usar Gmail o el servicio de correo configurado."],
    ],
  },
] as const;

type FlowStep = { title: string; detail: string };

const orderFlow: FlowStep[] = [
  { title: "Registro", detail: "El comprador elige publicaciones y entrega. El Gestor calcula el importe, reserva stock y envía el seguimiento." },
  { title: "Pago", detail: "El comprador adjunta el depósito. El gestor revisa cada sello y aprueba el pago o solicita otro comprobante." },
  { title: "Distribución", detail: "Con los pagos requeridos verificados, el gestor prepara el pedido y registra el despacho o la disponibilidad para recojo." },
  { title: "Entrega", detail: "El gestor confirma la entrega o el recojo. El comprador lo consulta en Seguimiento." },
];

const treasuryFlow: FlowStep[] = [
  { title: "Gestor → Tesorería", detail: "Al verificar un pago, el sistema solicita por correo la emisión por sello y adjunta el comprobante de depósito." },
  { title: "Tesorería → Gestor", detail: "Tesorería emite la boleta o factura y responde por correo con su número." },
  { title: "Gestor → comprador", detail: "El gestor registra los números en Pagos. Cuando están completos, el sistema los comunica al comprador." },
];

const responsibilities = [
  ["Comprador", "Registra y consulta su pedido, adjunta el depósito y recibe el número del comprobante."],
  ["Gestor operativo", "Toma pedidos, revisa pagos, registra números de emisión y confirma la distribución y la entrega. También registra distribuciones gratuitas."],
  ["Cuenta administradora", "Gestiona accesos y configuración reservada. Consulta pedidos y la documentación del sistema."],
  ["Tesorería Recaudación", "Recibe solicitudes, emite los comprobantes y comunica los números por correo."],
] as const;

function Connector({ wide }: { wide: string }) {
  return <ArrowDown aria-hidden="true" className={`mx-auto size-4 shrink-0 self-center text-muted-foreground ${wide}`} />;
}

function ProcessDiagram({ steps, id }: { steps: FlowStep[]; id: string }) {
  return (
    <ol role="list" aria-labelledby={id} className="mt-4 flex min-w-0 flex-col gap-2 @min-[56rem]:flex-row @min-[56rem]:items-stretch">
      {steps.map(({ title, detail }, index) => (
        <li key={title} className="flex min-w-0 flex-1 flex-col gap-2 @min-[56rem]:flex-row">
          <div className="min-w-0 flex-1 rounded-sm border border-border bg-background p-4">
            <div className="flex min-w-0 items-center gap-2">
              <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-sm bg-secondary text-xs font-semibold text-primary">{index + 1}</span>
              <h3 className="text-sm font-semibold">{title}</h3>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{detail}</p>
          </div>
          {index < steps.length - 1 ? <Connector wide="@min-[56rem]:-rotate-90" /> : null}
        </li>
      ))}
    </ol>
  );
}

export function SystemDiagrams() {
  return (
    <>
      <SettingsSection id="system-map" title="Mapa de arquitectura" description="El portal y el panel acceden al Gestor. La aplicación consulta la base de datos y se conecta con los servicios externos.">
        <ol role="list" aria-labelledby="system-map" className="mt-4 flex min-w-0 flex-col gap-2 @min-[48rem]:flex-row @min-[48rem]:items-stretch">
          {architecture.map(({ title, Icon, entries }, index) => (
            <li key={title} className="flex min-w-0 flex-1 flex-col gap-2 @min-[48rem]:flex-row">
              <div className={`min-w-0 flex-1 rounded-sm border ${index === 1 ? "border-primary/25 bg-secondary/45" : "border-border bg-background"}`}>
                <header className="flex items-center gap-2 border-b border-border px-4 py-3">
                  <Icon aria-hidden="true" className={`size-4 shrink-0 ${index === 1 ? "text-primary" : "text-muted-foreground"}`} />
                  <h3 className="text-sm font-semibold">{title}</h3>
                </header>
                <dl className="divide-y divide-border px-4">
                  {entries.map(([name, description]) => (
                    <div key={name} className="py-3">
                      <dt className="text-sm font-medium">{name}</dt>
                      <dd className="mt-1 text-sm leading-6 text-muted-foreground">{description}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              {index < architecture.length - 1 ? <Connector wide="@min-[48rem]:-rotate-90" /> : null}
            </li>
          ))}
        </ol>
      </SettingsSection>

      <SettingsSection id="order-lifecycle" title="Flujo de un pedido" description="El comprador inicia una compra en el portal y el gestor la atiende desde el panel.">
        <ProcessDiagram id="order-lifecycle" steps={orderFlow} />
        <p className="mt-3 rounded-sm border border-border bg-muted/35 px-4 py-3 text-sm leading-6 text-muted-foreground">
          <strong className="font-semibold text-foreground">Pedido gratuito.</strong> El gestor lo registra por S/ 0.00. El sistema reserva stock, pasa el pedido a Distribución y solicita la emisión a Tesorería sin adjuntar un depósito.
        </p>
      </SettingsSection>

      <SettingsSection id="treasury-handoff" title="Emisión de boletas y facturas" description="El intercambio con Tesorería se realiza por correo y puede completarse mientras avanza la distribución.">
        <ProcessDiagram id="treasury-handoff" steps={treasuryFlow} />
      </SettingsSection>

      <SettingsSection id="order-roles" title="Quién hace qué">
        <dl className="mt-4 divide-y divide-border rounded-sm border border-border px-4">
          {responsibilities.map(([title, detail]) => (
            <div key={title} className="grid gap-1 py-3 @min-[36rem]:grid-cols-[12rem_minmax(0,1fr)] @min-[36rem]:gap-4">
              <dt className="text-sm font-medium">{title}</dt>
              <dd className="text-sm leading-6 text-muted-foreground">{detail}</dd>
            </div>
          ))}
        </dl>
      </SettingsSection>
    </>
  );
}
