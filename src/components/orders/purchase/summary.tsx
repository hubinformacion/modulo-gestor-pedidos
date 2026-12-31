import { X, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/modules/orders/domain/money";
import { imprintNames } from "@/modules/orders/domain/types";
import { ImprintBadge } from "@/components/catalog/imprint-badge";
import type { OrderQuote } from "@/modules/orders/domain/pricing";

export function OrderSummary({
  quote,
  onRemove,
  editable = true,
  confirmation = false,
  onEdit,
}: {
  quote: OrderQuote;
  onRemove: (bookId: string) => void;
  editable?: boolean;
  confirmation?: boolean;
  onEdit?: () => void;
}) {
  return (
    <section className="rounded-sm border border-border bg-white" aria-labelledby="order-summary-title">
      <header className="flex min-h-12 items-center justify-between gap-2 border-b border-border bg-muted/45 px-4 py-2.5">
        <h2 id="order-summary-title" className="text-sm font-semibold">
          {confirmation ? "Resumen del pedido" : "Tu selección"}
        </h2>
        {onEdit ? (
          <Button
            variant="ghost"
            className="h-9 gap-1.5 px-2 text-xs text-primary"
            onClick={onEdit}
            aria-label="Editar publicaciones"
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            Editar
          </Button>
        ) : (
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {quote.quantity} {quote.quantity === 1 ? "unidad" : "unidades"}
          </span>
        )}
      </header>
      {quote.lines.length ? (
        <>
          <ul className="divide-y divide-border px-4">
            {quote.lines.map((line) => (
              <li key={line.book.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1 py-3">
                <div className="min-w-0">
                  <p className="break-words text-xs font-medium leading-5">
                    {line.quantity} × {line.book.title}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{formatMoney(line.unitPrice)} c/u</p>
                  {line.discount > 0 ? (
                    <p className="mt-1 break-words text-xs text-primary">
                      <span className="text-muted-foreground line-through">{formatMoney(line.baseUnitPrice)}</span> · −
                      {line.discountPercent}%
                      {quote.couponApplied ? ` · Cupón ${quote.couponApplied.code}` : " · Promoción"}
                    </p>
                  ) : null}
                  {confirmation || quote.orderType === "mixto" ? (
                    <div className="mt-1.5">
                      <ImprintBadge imprint={line.book.publisherImprint} />
                    </div>
                  ) : null}
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold leading-5 tabular-nums">{formatMoney(line.subtotal)}</p>
                  {editable ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="mt-0.5 size-11 text-muted-foreground"
                      onClick={() => onRemove(line.book.id)}
                      aria-label={`Eliminar ${line.book.title} de la selección`}
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 border-t border-border bg-muted/35 p-4">
            <div className="flex justify-between gap-2 text-xs">
              <dt className="text-muted-foreground">Publicaciones</dt>
              <dd className="shrink-0 tabular-nums">{formatMoney(quote.originalSubtotal)}</dd>
            </div>
            {quote.discountTotal > 0 ? (
              <div className="flex justify-between gap-2 text-xs text-primary">
                <dt className="break-words">
                  {quote.couponApplied ? `Cupón ${quote.couponApplied.code}` : "Descuento por promoción"}
                </dt>
                <dd className="shrink-0 tabular-nums">−{formatMoney(quote.discountTotal)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-2 text-xs">
              <dt className="text-muted-foreground">Envío</dt>
              <dd className="tabular-nums">
                {quote.shippingKnown
                  ? formatMoney(quote.shippingCost)
                  : quote.shippingUnavailable
                    ? "No disponible"
                    : "Por seleccionar"}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-t border-border pt-2.5">
              <dt className="text-sm font-semibold">{quote.shippingKnown ? "Total" : "Subtotal"}</dt>
              <dd className="text-lg font-semibold tracking-tight tabular-nums">{formatMoney(quote.total)}</dd>
            </div>
          </dl>
        </>
      ) : (
        <p className="px-4 py-4 text-xs leading-5 text-muted-foreground">
          Añade publicaciones para ver importes y cantidades.
        </p>
      )}
    </section>
  );
}

export function AccountBreakdown({ quote }: { quote: OrderQuote }) {
  if (quote.orderType !== "mixto") return null;
  return (
    <section className="rounded-sm border border-primary/20 bg-secondary/35" aria-labelledby="accounts-title">
      <h2 id="accounts-title" className="border-b border-primary/15 px-4 py-3 text-sm font-semibold">
        Depósitos por sello
      </h2>
      <div className="divide-y divide-primary/15 px-4">
        {quote.accounts.map((account) => (
          <div key={account.imprint} className="flex items-baseline justify-between gap-2 py-2.5 text-xs">
            <span className="font-medium">{imprintNames[account.imprint]}</span>
            <span className="shrink-0 font-semibold tabular-nums">{formatMoney(account.total)}</span>
          </div>
        ))}
      </div>
      <p className="border-t border-primary/15 p-4 text-xs leading-5 text-muted-foreground">
        Realiza dos depósitos. Si hay costo de envío, se incluye en la cuenta de Universidad.
      </p>
    </section>
  );
}
