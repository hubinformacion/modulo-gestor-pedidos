import { ArrowUpRight, MapPin, PackageCheck, Truck } from "lucide-react";
import { courierEstimate } from "@/modules/orders/domain/courier";
import { complimentaryPickupEntryInstructions, pickupEntryInstructions } from "@/modules/orders/domain/pickup";
import type { orders } from "@/db/schema";

type DeliveryOrder = Pick<
  typeof orders.$inferSelect,
  | "orderStatus"
  | "isComplimentary"
  | "deliveryType"
  | "deliveryZone"
  | "deliveryAddress"
  | "deliveryLibraryLocation"
  | "deliveryPickupHours"
  | "pickupContactName"
  | "deliveryMapUrl"
  | "deliveryDistrict"
  | "deliveryProvince"
  | "deliveryDepartment"
  | "deliveryReference"
  | "deliveryRecipient"
  | "deliveryRecipientPhone"
  | "courier"
  | "shippingTrackingCode"
  | "shippingTrackingUrl"
  | "dispatchedAt"
  | "deliveredAt"
>;
const dateFormat = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Lima",
});

export function DeliveryCard({ order }: { order: DeliveryOrder }) {
  const pickup = order.deliveryType === "recojo_campus";
  const sent = ["DESPACHADO", "ENTREGADO"].includes(order.orderStatus);
  const delivered = order.orderStatus === "ENTREGADO";
  const status = delivered
    ? "Entregado"
    : order.orderStatus === "CANCELADO"
      ? "Cancelado"
      : sent
        ? pickup
          ? "Disponible para recojo"
          : "En camino"
        : "Pendiente de distribución";
  const Icon = delivered ? PackageCheck : pickup ? MapPin : Truck;
  return (
    <section className="overflow-hidden rounded-sm border border-border bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/45 px-4 py-3">
        <h4 className="flex items-center gap-3 text-sm font-semibold">
          <Icon className="size-4 text-primary" aria-hidden="true" />
          {pickup ? "Recojo en biblioteca" : "Entrega a domicilio"}
        </h4>
        <span
          className={`rounded-sm px-3 py-1 text-xs font-medium ${delivered ? "bg-emerald-50 text-emerald-700" : "bg-secondary/60 text-primary"}`}
        >
          {status}
        </span>
      </div>
      <div className="grid gap-4 p-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold text-muted-foreground">
            {pickup ? "Biblioteca" : "Dirección de entrega"}
          </p>
          <p className="mt-2 text-sm font-medium leading-6">{order.deliveryAddress}</p>
          {pickup && order.deliveryLibraryLocation ? (
            <p className="mt-2 text-xs font-medium text-primary">{order.deliveryLibraryLocation}</p>
          ) : null}
          {pickup && order.deliveryPickupHours ? (
            <p className="mt-2 text-xs leading-6 text-muted-foreground">
              <strong>Horario:</strong> {order.deliveryPickupHours}
            </p>
          ) : null}
          {pickup && order.pickupContactName ? (
            <p className="mt-2 text-xs leading-6 text-primary">
              Pregunta por <strong>{order.pickupContactName}</strong> para recoger tus publicaciones.
            </p>
          ) : null}
          {order.deliveryMapUrl ? (
            <a
              href={order.deliveryMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary underline underline-offset-4"
            >
              Ver ubicación en Google Maps
              <ArrowUpRight className="size-3" />
            </a>
          ) : null}
          {order.deliveryDistrict ? (
            <p className="mt-1 text-xs leading-6 text-muted-foreground">
              {order.deliveryDistrict}, {order.deliveryProvince}, {order.deliveryDepartment}
            </p>
          ) : null}
          {order.deliveryReference ? (
            <p className="mt-2 text-xs leading-6 text-muted-foreground">Referencia: {order.deliveryReference}</p>
          ) : null}
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground">
            {pickup ? "Persona que recoge" : "Persona que recibe"}
          </p>
          <p className="mt-2 text-sm font-medium">{order.deliveryRecipient}</p>
          {order.deliveryRecipientPhone ? (
            <p className="mt-2 text-xs text-muted-foreground">{order.deliveryRecipientPhone}</p>
          ) : null}
          {pickup && !delivered && order.orderStatus !== "CANCELADO" ? (
            <p className="mt-3 text-xs leading-6 text-muted-foreground">
              {order.isComplimentary ? complimentaryPickupEntryInstructions : pickupEntryInstructions}
            </p>
          ) : null}
        </div>
      </div>
      {!pickup && !delivered && order.orderStatus !== "CANCELADO" ? (
        <p className="border-t border-border bg-muted/45 px-4 py-3 text-xs leading-6 text-muted-foreground">
          {courierEstimate(order.deliveryZone)}
        </p>
      ) : null}
      {!pickup && sent ? (
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-border bg-muted/35 p-4">
          <div>
            <p className="text-xs text-muted-foreground">Courier</p>
            <p className="mt-1 text-sm font-semibold">{order.courier || "No registrado"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Número de guía</p>
            <p className="mt-1 text-sm font-semibold tabular-nums">{order.shippingTrackingCode || "No registrado"}</p>
          </div>
          {order.shippingTrackingUrl ? (
            <a
              href={order.shippingTrackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex cursor-pointer items-center gap-2 min-h-11 rounded-sm border border-primary/20 bg-white px-4 text-xs font-semibold text-primary hover:bg-secondary/40 sm:ml-auto"
            >
              Seguir envío
              <ArrowUpRight className="size-4" />
            </a>
          ) : null}
        </div>
      ) : null}
      {order.dispatchedAt || order.deliveredAt ? (
        <dl className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border px-4 py-3 text-xs leading-5 text-muted-foreground">
          {order.dispatchedAt ? (
            <div>
              <dt className="inline font-medium">{pickup ? "Disponible desde" : "Enviado"}: </dt>
              <dd className="inline">{dateFormat.format(order.dispatchedAt)}</dd>
            </div>
          ) : null}
          {order.deliveredAt ? (
            <div>
              <dt className="inline font-medium">Entregado: </dt>
              <dd className="inline">{dateFormat.format(order.deliveredAt)}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </section>
  );
}
