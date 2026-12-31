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

type PurchaseTotals = {
  subtotal: string;
  shipping: string;
  total: string;
  discountTotal: string;
  couponCode: string | null;
};

export function PurchaseDetail({ items, totals }: { items: PurchaseItem[]; totals: PurchaseTotals }) {
  const units = items.reduce((sum, item) => sum + item.quantity, 0);
  const amounts = [
    ["Subtotal neto", totals.subtotal],
    ...(toCents(totals.discountTotal) > 0
      ? [[totals.couponCode ? `Cupón ${totals.couponCode} incluido` : "Descuento incluido", totals.discountTotal]]
      : []),
    ["Envío", totals.shipping],
    ["Total", totals.total],
  ];
  return (
    <section className="min-w-0" aria-labelledby="purchase-detail-title">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 id="purchase-detail-title" className="text-base font-semibold">
          Detalle de la compra
        </h3>
        <span className="text-xs text-muted-foreground">
          {units} {units === 1 ? "ejemplar" : "ejemplares"}
        </span>
      </div>
      <div
        className="overflow-x-auto rounded-[4px] border border-border focus-visible:outline-primary"
        role="region"
        aria-label="Publicaciones e importes del pedido"
        tabIndex={0}
      >
        <SortableTable className="w-full min-w-[24rem] text-left text-xs">
          <thead className="border-b border-border bg-muted">
            <tr>
              {["Código", "Publicación", "Cantidad", "Precio", "Importe"].map((label) => (
                <th key={label} scope="col" className="px-3 py-2 font-medium">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((item) => (
              <tr key={item.id}>
                <td className="px-3 py-2 font-mono text-muted-foreground">{item.code || "—"}</td>
                <td className="px-3 py-2 font-medium leading-5">{item.title}</td>
                <td className="px-3 py-2 tabular-nums">{item.quantity}</td>
                <td
                  className="whitespace-nowrap px-3 py-2 tabular-nums"
                  data-sort-value={formatMoney(toCents(item.price))}
                >
                  {item.discountPercent && item.basePrice ? (
                    <span className="mr-1.5 text-muted-foreground line-through">
                      {formatMoney(toCents(item.basePrice))}
                    </span>
                  ) : null}
                  {formatMoney(toCents(item.price))}
                  {item.discountPercent ? (
                    <span className="ml-1.5 font-medium text-primary">−{item.discountPercent}%</span>
                  ) : null}
                </td>
                <td className="whitespace-nowrap px-3 py-2 font-semibold tabular-nums">
                  {formatMoney(toCents(item.subtotal))}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot role="rowgroup" className="block border-t border-border bg-muted/40 md:table-footer-group">
            {amounts.map(([label, amount]) => (
              <tr
                key={label}
                role="row"
                className="flex items-start justify-between gap-3 last:border-t last:border-border last:text-sm last:font-semibold md:table-row"
              >
                <th
                  scope="row"
                  role="rowheader"
                  colSpan={4}
                  className="min-w-0 break-words px-3 py-2 text-left font-medium md:text-right"
                >
                  {label}
                </th>
                <td role="cell" className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                  {formatMoney(toCents(amount))}
                </td>
              </tr>
            ))}
          </tfoot>
        </SortableTable>
      </div>
    </section>
  );
}
