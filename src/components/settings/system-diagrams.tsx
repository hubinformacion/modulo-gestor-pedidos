import type { ReactNode } from "react";
import { SettingsSection } from "./settings-page";
import { ArchitectureGraphic, OrderStatesGraphic, TreasurySequenceGraphic } from "./system-diagram-graphics";

const responsibilities = [
  ["Comprador", "Registra y consulta su pedido, adjunta el depósito y recibe el número del comprobante."],
  [
    "Gestor operativo",
    "Toma pedidos, revisa pagos, registra números de emisión y confirma la distribución y la entrega. También registra distribuciones gratuitas.",
  ],
  [
    "Cuenta administradora",
    "Gestiona accesos y configuración reservada. Consulta pedidos y la documentación del sistema.",
  ],
  ["Tesorería Recaudación", "Recibe solicitudes, emite los comprobantes y comunica los números por correo."],
] as const;

function DiagramFigure({ label, caption, children }: { label: string; caption: ReactNode; children: ReactNode }) {
  return (
    <figure className="mt-4 min-w-0">
      <p className="mb-2 text-xs leading-5 text-muted-foreground @min-[60.125rem]:hidden">
        Desplaza el diagrama horizontalmente para ver el recorrido completo.
      </p>
      <div
        className="diagram-container w-full max-w-full overflow-x-auto rounded-sm border border-border focus-visible:outline-2 focus-visible:outline-primary print:overflow-visible"
        role="region"
        aria-label={label}
        tabIndex={0}
      >
        {children}
      </div>
      <figcaption className="mt-2 max-w-4xl text-sm leading-6 text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}

export function SystemDiagrams() {
  return (
    <>
      <SettingsSection id="system-map" title="Mapa de arquitectura">
        <DiagramFigure
          label="Lienzo del mapa de arquitectura"
          caption="Desde WordPress, el comprador abre su seguimiento con un enlace privado. El panel exige una cuenta de Google autorizada. Drive conserva los archivos privados, y Gmail gestiona el intercambio con Tesorería."
        >
          <ArchitectureGraphic />
        </DiagramFigure>
      </SettingsSection>

      <SettingsSection id="order-lifecycle" title="Ciclo del pedido">
        <DiagramFigure
          label="Lienzo de estados del pedido"
          caption={
            <>
              El gestor revisa el pago por sello. Si lo observa, el comprador puede adjuntar otro comprobante. El
              comprador puede cancelar antes de que se verifique un pago. El gestor asignado puede anular antes del
              despacho.
            </>
          }
        >
          <OrderStatesGraphic />
        </DiagramFigure>
      </SettingsSection>

      <SettingsSection id="treasury-handoff" title="Secuencia de emisión de boletas y facturas">
        <DiagramFigure
          label="Lienzo de la secuencia con Tesorería"
          caption="Se solicita la emisión por sello. Para una compra con pago se adjunta el comprobante de depósito verificado. En un pedido gratuito, se indica el importe cero. El aviso al comprador sale cuando se registran todos los números requeridos."
        >
          <TreasurySequenceGraphic />
        </DiagramFigure>
      </SettingsSection>

      <SettingsSection id="order-roles" title="Quién hace qué">
        <dl className="mt-4 divide-y divide-border rounded-sm border border-border px-4">
          {responsibilities.map(([title, detail]) => (
            <div
              key={title}
              className="grid gap-1 py-3 @min-[36rem]:grid-cols-[12rem_minmax(0,1fr)] @min-[36rem]:gap-4"
            >
              <dt className="text-sm font-medium">{title}</dt>
              <dd className="text-sm leading-6 text-muted-foreground">{detail}</dd>
            </div>
          ))}
        </dl>
      </SettingsSection>
    </>
  );
}
