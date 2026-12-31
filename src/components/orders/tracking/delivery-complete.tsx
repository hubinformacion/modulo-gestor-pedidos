import { CircleCheck } from "lucide-react";

const dateFormat = new Intl.DateTimeFormat("es-PE", { dateStyle: "long", timeZone: "America/Lima" });

export function DeliveryComplete({ deliveredAt }: { deliveredAt?: Date | null }) {
  return (
    <section
      aria-labelledby="completed-delivery-title"
      className="flex items-start gap-3 rounded-sm border border-emerald-200 bg-emerald-50 p-4"
    >
      <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-700" aria-hidden="true" />
      <div className="min-w-0">
        <h3 id="completed-delivery-title" className="text-base font-semibold text-emerald-900">
          Entrega confirmada
        </h3>
        {deliveredAt ? (
          <p className="mt-1 text-sm leading-6 text-emerald-900">Registrada el {dateFormat.format(deliveredAt)}.</p>
        ) : null}
        <p className="mt-1 text-sm leading-6 text-emerald-800">
          Puedes consultar tus boletas o facturas en Pago cuando estén disponibles.
        </p>
      </div>
    </section>
  );
}
