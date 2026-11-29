import { SortableTable } from "@/components/workspace/sortable-table";
import { formatMoney, toCents } from "@/modules/orders/domain/money";

type PurchaseItem = {
  basePrice?: string | null;
  discountPercent?: number;
  id: string;
  code: string | null;
  title: string;
  quantity: number;
  price: string;
  subtotal: string;
};

export function PurchaseDetail({ items }: { items: PurchaseItem[] }) {
  const units = items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <section className="min-w-0" aria-labelledby="purchase-detail-title">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 id="purchase-detail-title" className="text-base font-semibold">Detalle de la compra</h3>
        <span className="text-xs text-muted-foreground">{units} {units === 1 ? "ejemplar" : "ejemplares"}</span>
      </div>
      <div className="overflow-x-auto rounded-[4px] border border-border focus-visible:outline-primary" role="region" aria-label="Publicaciones e importes del pedido" tabIndex={0}>
        <SortableTable className="w-full min-w-[24rem] text-left text-xs">
          <thead className="border-b border-border bg-muted">
            <tr>{["Código", "Publicación", "Cantidad", "Precio", "Importe"].map((label) => (
              <th key={label} scope="col" className="px-3 py-2 font-medium">{label}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((item) => (
              <tr key={item.id}>
                <td className="px-3 py-2 font-mono text-muted-foreground">{item.code || "—"}</td>
                <td className="px-3 py-2 font-medium leading-5">{item.title}</td>
                <td className="px-3 py-2 tabular-nums">{item.quantity}</td>
                <td className="whitespace-nowrap px-3 py-2 tabular-nums" data-sort-value={formatMoney(toCents(item.price))}>
                  {item.discountPercent && item.basePrice ? <span className="mr-1.5 text-muted-foreground line-through">{formatMoney(toCents(item.basePrice))}</span> : null}
                  {formatMoney(toCents(item.price))}
                  {item.discountPercent ? <span className="ml-1.5 font-medium text-primary">−{item.discountPercent}%</span> : null}
                </td>
                <td className="whitespace-nowrap px-3 py-2 font-semibold tabular-nums">{formatMoney(toCents(item.subtotal))}</td>
              </tr>
            ))}
          </tbody>
        </SortableTable>
      </div>
    </section>
  );
}

export function PurchaseTotals({ subtotal, shipping, total, discountTotal = "0", couponCode }: {
  subtotal: string;
  shipping: string;
  total: string;
  discountTotal?: string;
  couponCode?: string | null;
}) {
  return (
    <section aria-labelledby="purchase-totals-title">
      <h3 id="purchase-totals-title" className="mb-3 text-sm font-semibold">Importes</h3>
      <dl className="grid gap-2 text-xs">
        <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Publicaciones</dt><dd className="shrink-0 tabular-nums">{formatMoney(toCents(subtotal))}</dd></div>
        {toCents(discountTotal) > 0 ? <div className="flex justify-between gap-3"><dt className="min-w-0 break-words text-muted-foreground">{couponCode ? `Cupón ${couponCode} incluido` : "Descuento incluido"}</dt><dd className="shrink-0 tabular-nums">{formatMoney(toCents(discountTotal))}</dd></div> : null}
        <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Envío</dt><dd className="shrink-0 tabular-nums">{formatMoney(toCents(shipping))}</dd></div>
        <div className="mt-0.5 flex justify-between gap-3 border-t border-border pt-2 text-sm font-semibold"><dt>Total</dt><dd className="shrink-0 tabular-nums">{formatMoney(toCents(total))}</dd></div>
      </dl>
    </section>
  );
}
