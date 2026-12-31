import { emailDetails, emailNote, emailShell, escapeHtml, type EmailDetail } from "@/integrations/email/template";
import { formatMoney, toCents } from "@/modules/orders/domain/money";
import type { DeliveryKind } from "@/modules/orders/domain/types";

type TreasuryPaymentMail = {
  customerName: string;
  customerDocument: string;
  customerPhone: string;
  customerEmail: string;
  billingRuc: string | null;
  billingBusinessName: string | null;
  billingAddress: string | null;
  deliveryType: DeliveryKind;
  deliveryAddress: string;
  isComplimentary: boolean;
  items: { title: string; quantity: number; unitPrice: string; subtotal: string }[];
  subtotal: string;
  shipping: string;
  total: string;
  logoCid: string;
};

export function buildTreasuryPaymentMail(input: TreasuryPaymentMail) {
  const type = input.billingRuc ? "factura" : "boleta";
  const title = "Emisión de comprobante de pago";
  const subject = input.isComplimentary ? `${title} · Operación sin costo` : title;
  const greeting = "Estimado equipo de Tesorería Recaudación:";
  const requestStart = "Solicitamos emitir y enviar la";
  const requestEnd =
    "al correo del cliente. Por favor, remítannos el número del comprobante emitido en respuesta a este correo.";
  const note = input.isComplimentary
    ? "Esta operación corresponde a una distribución gratuita. Los importes son S/ 0.00 y no hubo depósito del cliente."
    : "Adjuntamos el comprobante de depósito presentado por el cliente.";
  const money = (amount: string) => formatMoney(toCents(amount));
  const fiscal: EmailDetail[] = [
    ...(input.billingRuc
      ? ([
          ["RUC", input.billingRuc],
          ["Razón social", input.billingBusinessName ?? ""],
          ["Dirección fiscal", input.billingAddress ?? ""],
        ] satisfies EmailDetail[])
      : ([
          ["DNI / documento", input.customerDocument],
          ["Nombres y apellidos", input.customerName],
          ...(input.deliveryType === "delivery"
            ? [["Dirección de entrega", input.deliveryAddress] satisfies EmailDetail]
            : []),
        ] satisfies EmailDetail[])),
    ["Teléfono", input.customerPhone],
    ["Correo", input.customerEmail],
  ];
  const amounts: EmailDetail[] = [
    ["Subtotal neto", money(input.subtotal)],
    ["Flete", money(input.shipping)],
    ["Total", money(input.total), "strong"],
  ];
  const cell = "padding:9px 6px;border-bottom:1px solid #e4e4e7;font-size:12px;vertical-align:top";
  const totalsRows = amounts
    .map(([label, value, tone]) => {
      const emphasis = tone === "strong" ? ";background:#f5effc;color:#4b0786;font-weight:700" : "";
      return `<tr>
      <th scope="row" colspan="3" align="right" style="${cell};font-weight:500${emphasis}">${escapeHtml(label)}</th>
      <td align="right" style="${cell};white-space:nowrap${emphasis}">${escapeHtml(value)}</td>
    </tr>`;
    })
    .join("");
  const rows = input.items
    .map(
      ({ title, quantity, unitPrice, subtotal }) => `<tr>
    <td style="${cell};overflow-wrap:anywhere">${escapeHtml(title)}</td><td align="right" style="${cell}">${quantity}</td>
    <td align="right" style="${cell};white-space:nowrap">${escapeHtml(money(unitPrice))}</td><td align="right" style="${cell};white-space:nowrap">${escapeHtml(money(subtotal))}</td>
  </tr>`,
    )
    .join("");
  const html = emailShell({
    title,
    logoCid: input.logoCid,
    showModule: false,
    content: `<p style="margin:0 0 8px;color:#3f3f46">${escapeHtml(greeting)}</p>
    <p style="margin:0 0 16px;color:#3f3f46">${requestStart} <strong style="color:#4b0786">${type}</strong> ${requestEnd}</p>
    ${input.isComplimentary ? `<p style="margin:0 0 20px;padding:10px 12px;background:#f5effc;color:#4b0786"><strong>Distribución gratuita</strong><br>${escapeHtml(note)}</p>` : ""}
    <h2 style="margin:0 0 8px;font-size:14px;font-weight:600">Datos del cliente</h2>
    ${emailDetails(fiscal)}
    <h2 style="margin:0 0 8px;font-size:14px;font-weight:600">Detalle del pedido</h2>
    <table width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 14px;border-collapse:collapse">
      <thead><tr>${["Publicación", "Cant.", "P. unitario", "Importe"].map((label, index) => `<th scope="col" align="${index === 0 ? "left" : "right"}" style="${cell};background:#f4f4f5;font-weight:600">${label}</th>`).join("")}</tr></thead>
      <tbody>${rows}</tbody>
      <tfoot>${totalsRows}</tfoot>
    </table>
    ${input.isComplimentary ? "" : emailNote(note)}`,
  });
  const text = [
    title,
    greeting,
    `${requestStart} ${type} ${requestEnd}`,
    ...(input.isComplimentary ? [note] : []),
    "Datos del cliente",
    ...fiscal.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`),
    "Detalle del pedido",
    ...input.items.map(
      ({ title, quantity, unitPrice, subtotal }) =>
        `${quantity} × ${title} · ${money(unitPrice)} por unidad · ${money(subtotal)}`,
    ),
    ...amounts.map(([label, value]) => `${label}: ${value}`),
    ...(input.isComplimentary ? [] : [note]),
  ].join("\n");
  return { subject, html, text };
}
