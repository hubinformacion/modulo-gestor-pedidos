import { formatOrderNumber } from "@/modules/orders/domain/number";
import { CancelOrderControls } from "@/components/orders/cancel-order-controls";
import { canBuyerCancel } from "@/modules/orders/domain/cancellation-validation";
import { customerSaleIssuances } from "@/modules/orders/data/sale-documents";
import { StoredAttachmentPreview } from "@/components/orders/stored-attachment-preview";
import { DeliveryComplete } from "@/components/orders/tracking/delivery-complete";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { customerTrackingUrl } from "@/integrations/wordpress/customer-links";
import { getPublicOrigin } from "@/shared/config/application";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, FileDown } from "lucide-react";
import { getTrackedOrder } from "@/modules/orders/data/tracking";
import { getOrderBankAccounts } from "@/modules/settings/application/payment-config";
import { googleConfigured } from "@/shared/config/google";
import { formatMoney, toCents } from "@/modules/orders/domain/money";
import { ImprintBadge } from "@/components/catalog/imprint-badge";
import { imprintNames } from "@/modules/orders/domain/types";
import { ReceiptArea } from "@/components/orders/tracking/controls";
import { ReceiptAcknowledgement } from "@/components/orders/tracking/receipt-acknowledgement";
import { DeliveryCard } from "@/components/orders/tracking/delivery-card";
import { CustomerProgress } from "@/components/orders/tracking/order-progress";
import { OrderLiveRefresh } from "@/components/orders/live-refresh";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;
export const metadata: Metadata = {
  title: "Mi pedido",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
const paymentLabels = {
  PENDIENTE: "Pendiente de comprobante",
  EN_REVISION: "En revisión",
  VERIFICADO: "Pago confirmado",
  RECHAZADO: "Adjunta otro comprobante",
  NO_APLICA: "No aplica",
};
const dateFormat = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Lima",
});
export default async function TrackingPage({ params }: { params: Promise<{ tracking_token: string }> }) {
  const { tracking_token } = await params;
  const tracking = await getTrackedOrder(tracking_token);
  if (!tracking) notFound();
  const publicLink = customerTrackingUrl(tracking_token);
  if ((await headers()).get("sec-fetch-dest") === "document" && new URL(publicLink).origin !== getPublicOrigin())
    redirect(publicLink);
  const { order, items, activity } = tracking;
  const [banks, sale] = await Promise.all([
    order.isComplimentary ? Promise.resolve(null) : getOrderBankAccounts(order.paymentAccounts),
    customerSaleIssuances(order.id),
  ]);
  const closed = ["ENTREGADO", "CANCELADO"].includes(order.orderStatus);
  const applicable = (["universidad", "instituto"] as const).filter(
    (imprint) =>
      (imprint === "universidad" ? order.paymentStatusUniversidad : order.paymentStatusInstituto) !== "NO_APLICA",
  );
  const events = activity.filter((event, index) => index === 0 || event.detail !== activity[index - 1].detail);

  const paymentPanel = (
    <section aria-labelledby="payments-title" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-56">
          <h3 id="payments-title" className="text-base font-semibold tracking-tight">
            Pagos y comprobantes
          </h3>
          <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
            {order.isComplimentary
              ? "Este pedido es sin costo. Aquí puedes consultar el comprobante cuando esté disponible."
              : order.orderStatus !== "PENDIENTE_PAGO"
                ? "Consulta el estado de tus pagos."
                : order.orderType === "mixto"
                  ? "Realiza un depósito por sello y adjunta cada comprobante en su sección."
                  : "Deposita en una de las cuentas indicadas y adjunta el comprobante."}
          </p>
        </div>
        {!order.isComplimentary ? (
          <Link
            href={`/seguimiento/${tracking_token}/guia`}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-sm border border-border bg-white px-3 text-xs font-medium text-primary hover:bg-secondary/45"
          >
            <FileDown className="size-4" aria-hidden="true" />
            Guía de pago
          </Link>
        ) : null}
      </div>

      {!order.isComplimentary
        ? applicable.map((imprint) => {
            const accounts = banks?.[imprint];
            const sameHolder = accounts?.length ? accounts.every((bank) => bank.holder === accounts[0].holder) : false;
            const payment = imprint === "universidad" ? order.paymentStatusUniversidad : order.paymentStatusInstituto;
            const reason = imprint === "universidad" ? order.rejectionUniversidad : order.rejectionInstituto;
            const amount = imprint === "universidad" ? order.totalUniversidad : order.totalInstituto;
            const cancelled = order.orderStatus === "CANCELADO";
            const canUpload = order.orderStatus === "PENDIENTE_PAGO" && ["PENDIENTE", "RECHAZADO"].includes(payment);
            const label = cancelled
              ? payment === "VERIFICADO"
                ? "Pago verificado antes de la anulación"
                : payment === "EN_REVISION"
                  ? "Comprobante conservado"
                  : "Pedido cancelado"
              : paymentLabels[payment];

            return (
              <section
                key={imprint}
                aria-label={imprintNames[imprint]}
                className="min-w-0 rounded-sm border border-border"
              >
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/45 px-3.5 py-3 sm:px-4">
                  <div className="min-w-0">
                    <ImprintBadge imprint={imprint} />
                    <p
                      className={`mt-1 text-xs font-medium ${payment === "RECHAZADO" ? "text-red-700" : payment === "VERIFICADO" ? "text-emerald-700" : "text-muted-foreground"}`}
                    >
                      {label}
                    </p>
                  </div>
                  <p className="text-lg font-semibold tabular-nums">{formatMoney(toCents(amount))}</p>
                </header>
                <div className="space-y-3 px-3.5 py-3.5 sm:p-4">
                  {payment === "VERIFICADO" ? (
                    <p className="flex items-start gap-2 rounded-sm border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-800">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      El pago de este sello ya está confirmado.
                    </p>
                  ) : cancelled ? (
                    <p className="text-sm leading-6 text-muted-foreground">
                      Este pedido fue cancelado. No realices nuevos depósitos.
                    </p>
                  ) : (
                    <>
                      {reason ? (
                        <div className="rounded-sm border border-red-200 bg-red-50 p-3 text-sm leading-6 text-red-800">
                          <p className="font-semibold">Qué debes corregir</p>
                          <p>{reason}</p>
                        </div>
                      ) : null}
                      {payment === "EN_REVISION" ? <ReceiptAcknowledgement imprint={imprint} /> : null}
                      {payment !== "EN_REVISION" && accounts?.length ? (
                        <details open className="group rounded-sm border border-border">
                          <summary className="min-h-11 cursor-pointer bg-muted/45 px-3 py-3 text-xs font-semibold">
                            Cuentas para el depósito
                          </summary>
                          {sameHolder ? (
                            <p className="border-t border-border px-3 py-2 text-xs leading-5 text-muted-foreground">
                              Titular: {accounts[0].holder}
                            </p>
                          ) : null}
                          <ul className="divide-y divide-border border-t border-border">
                            {accounts.map((bank) => (
                              <li
                                key={`${bank.bank}-${bank.account}`}
                                className="grid min-w-0 gap-2 px-3 py-2.5 min-[420px]:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)]"
                              >
                                <div>
                                  <p className="text-sm font-medium">{bank.bank}</p>
                                  {!sameHolder ? (
                                    <p className="mt-0.5 text-xs text-muted-foreground">{bank.holder}</p>
                                  ) : null}
                                </div>
                                <dl className="min-w-0 space-y-1 text-xs">
                                  <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-2">
                                    <dt className="text-muted-foreground">Cuenta</dt>
                                    <dd className="break-all font-mono">{bank.account}</dd>
                                  </div>
                                  <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-2">
                                    <dt className="text-muted-foreground">CCI</dt>
                                    <dd className="break-all font-mono">{bank.cci}</dd>
                                  </div>
                                </dl>
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : null}
                      {canUpload ? (
                        <div className="border-t border-border pt-3">
                          <h4 className="mb-2 text-sm font-semibold">Adjunta tu comprobante</h4>
                          <ReceiptArea token={tracking_token} imprint={imprint} enabled={googleConfigured()} />
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              </section>
            );
          })
        : null}

      {sale.numbers.length || sale.files.length ? (
        <section aria-labelledby="sale-documents-title" className="rounded-sm border border-border">
          <header className="border-b border-border bg-muted/45 px-4 py-3">
            <h3 id="sale-documents-title" className="text-sm font-semibold">
              {order.billingRuc ? "Facturas de tu compra" : "Boletas de tu compra"}
            </h3>
            {sale.numbers.length ? (
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {order.orderStatus === "CANCELADO"
                  ? "Estos números se registraron antes de la cancelación."
                  : "Tesorería Recaudación te enviará el comprobante por correo en los próximos días."}
              </p>
            ) : null}
          </header>
          {sale.numbers.length ? (
            <dl className="divide-y divide-border">
              {sale.numbers.map(({ imprint, number }) => (
                <div key={imprint} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <dt>
                    <ImprintBadge imprint={imprint} />
                  </dt>
                  <dd
                    className="min-w-0 break-all font-mono text-sm font-semibold"
                    aria-label={`${order.billingRuc ? "Número de factura" : "Número de boleta"} ${number}`}
                  >
                    {number}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
          {sale.files.length ? (
            <details
              className={`px-4 py-2 ${sale.numbers.length ? "border-t border-border" : ""}`}
              open={!sale.numbers.length}
            >
              <summary className="text-xs font-medium text-muted-foreground">Documentos anteriores</summary>
              <ul className="divide-y divide-border">
                {sale.files.map((file) => {
                  const url = `/seguimiento/${tracking_token}/documentos/${file.id}`;
                  const pdf = file.mimeType === "application/pdf";
                  return (
                    <li key={file.id} className="min-w-0 py-2">
                      <a
                        download
                        href={url}
                        className="flex min-h-11 flex-wrap items-center justify-between gap-2 text-xs font-medium text-primary hover:underline"
                      >
                        <span className="flex min-w-0 flex-wrap items-center gap-2">
                          <ImprintBadge imprint={file.imprint} />
                          <span className="break-all">{file.name}</span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1.5">
                          <FileDown className="size-4" aria-hidden="true" />
                          Descargar {pdf ? "PDF" : "XML"}
                        </span>
                      </a>
                      {pdf ? <StoredAttachmentPreview name={file.name} url={url} /> : null}
                    </li>
                  );
                })}
              </ul>
            </details>
          ) : null}
        </section>
      ) : null}
    </section>
  );

  const distributionPanel = (
    <section aria-labelledby="customer-distribution-title" className="space-y-3">
      <header>
        <h3 id="customer-distribution-title" className="text-base font-semibold tracking-tight">
          Distribución de tus publicaciones
        </h3>
        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
          {order.orderStatus === "CANCELADO"
            ? "El pedido está cancelado y no continuará su distribución."
            : ["DESPACHADO", "ENTREGADO"].includes(order.orderStatus)
              ? order.deliveryType === "delivery"
                ? "El pedido ya fue enviado. Consulta los datos del courier."
                : "Aquí puedes consultar los datos del recojo en biblioteca."
              : "Te avisaremos cuando el pedido salga o esté listo para recoger."}
        </p>
      </header>
      <DeliveryCard order={order} />
    </section>
  );

  const deliveryPanel =
    order.orderStatus === "ENTREGADO" ? (
      <DeliveryComplete deliveredAt={order.deliveredAt} />
    ) : (
      <section aria-labelledby="delivery-title" className="space-y-2">
        <h3 id="delivery-title" className="text-base font-semibold tracking-tight">
          {order.orderStatus === "CANCELADO" ? "Pedido cancelado" : "Confirmación de entrega"}
        </h3>
        <p className="text-sm leading-6 text-muted-foreground">
          {order.orderStatus === "CANCELADO"
            ? order.cancellationReason || "El pedido fue cancelado antes del despacho."
            : "Te enviaremos una confirmación por correo cuando recibas o recojas tus publicaciones."}
        </p>
      </section>
    );

  return (
    <main id="contenido" className="public-order-surface mx-auto w-full max-w-[88rem] px-4 py-6 sm:px-8 sm:py-8">
      <header className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3 border-b border-border pb-4 sm:pb-5">
        <div className="min-w-0">
          <h1 className="page-heading">Pedido {formatOrderNumber(order.orderNumber)}</h1>
          <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
            Hola, {order.customerName}. Consulta el estado de tu compra.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-xs text-muted-foreground">Registrado {dateFormat.format(order.createdAt)}</p>
          <div className="flex flex-wrap items-center gap-2">
            {canBuyerCancel(order) ? (
              <CancelOrderControls
                mode="comprador"
                reference={tracking_token}
                version={order.updatedAt.toISOString()}
                hasPayment={[order.paymentStatusUniversidad, order.paymentStatusInstituto].includes("EN_REVISION")}
                confirmationContainerId="buyer-cancellation-confirmation"
              />
            ) : null}
            <OrderLiveRefresh finished={closed} />
          </div>
        </div>
      </header>

      <div id="buyer-cancellation-confirmation" className="mt-3 empty:hidden" />

      <div className="mt-4 grid min-w-0 items-start gap-4 min-[900px]:grid-cols-[minmax(0,1fr)_16rem] min-[1120px]:grid-cols-[minmax(0,1fr)_17.5rem] min-[1120px]:gap-5 min-[1320px]:grid-cols-[minmax(0,1fr)_19rem] min-[1320px]:gap-6 sm:mt-5">
        <CustomerProgress
          key={order.orderStatus}
          order={{
            orderStatus: order.orderStatus,
            deliveryType: order.deliveryType,
            isComplimentary: order.isComplimentary,
            paymentStatusUniversidad: order.paymentStatusUniversidad,
            paymentStatusInstituto: order.paymentStatusInstituto,
          }}
          panels={[paymentPanel, distributionPanel, deliveryPanel]}
        />

        <aside aria-label="Información del pedido" className="min-w-0 space-y-3">
          <section aria-labelledby="tracking-summary" className="rounded-sm border border-border">
            <h2 id="tracking-summary" className="border-b border-border bg-muted/45 px-4 py-3 text-sm font-semibold">
              Detalle de tu compra
            </h2>
            <ul className="divide-y divide-border px-4">
              {items.map((item, index) => (
                <li key={index} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="break-words font-medium leading-5">
                      {item.quantity} × {item.title}
                    </p>
                    <p className="mt-0.5 text-muted-foreground">{formatMoney(toCents(item.unitPrice))} c/u</p>
                    {item.discountPercent > 0 ? (
                      <p className="mt-1 break-words text-primary">
                        <span className="text-muted-foreground line-through">
                          {formatMoney(toCents(item.baseUnitPrice ?? item.unitPrice))}
                        </span>{" "}
                        · −{item.discountPercent}%{order.couponCode ? ` · Cupón ${order.couponCode}` : " · Promoción"}
                      </p>
                    ) : null}
                    {order.orderType === "mixto" && item.publisherImprint ? (
                      <div className="mt-1.5">
                        <ImprintBadge imprint={item.publisherImprint} />
                      </div>
                    ) : null}
                  </div>
                  <span className="shrink-0 font-medium tabular-nums">{formatMoney(toCents(item.subtotal))}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t border-border bg-muted/35 p-4 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Publicaciones</dt>
                <dd className="shrink-0 tabular-nums">
                  {formatMoney(toCents(order.subtotalUniversidad) + toCents(order.subtotalInstituto))}
                </dd>
              </div>
              {Number(order.discountTotal) > 0 ? (
                <div className="flex justify-between gap-2 text-primary">
                  <dt className="break-words">
                    {order.couponCode ? `Cupón ${order.couponCode} incluido` : "Descuento incluido"}
                  </dt>
                  <dd className="shrink-0 tabular-nums">{formatMoney(toCents(order.discountTotal))}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Envío</dt>
                <dd className="shrink-0 tabular-nums">{formatMoney(toCents(order.shippingCost))}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2 border-t border-border pt-2.5">
                <dt className="text-sm font-semibold">Total</dt>
                <dd className="shrink-0 text-lg font-semibold tabular-nums">{formatMoney(toCents(order.total))}</dd>
              </div>
            </dl>
          </section>

          {order.orderType === "mixto" && !order.isComplimentary ? (
            <section
              aria-labelledby="tracking-accounts"
              className="rounded-sm border border-primary/20 bg-secondary/35"
            >
              <h2 id="tracking-accounts" className="border-b border-primary/15 px-4 py-3 text-sm font-semibold">
                Importes por sello
              </h2>
              <dl className="divide-y divide-primary/15 px-4">
                {applicable.map((imprint) => (
                  <div key={imprint} className="flex items-baseline justify-between gap-2 py-2.5 text-xs">
                    <dt className="font-medium">{imprintNames[imprint]}</dt>
                    <dd className="shrink-0 font-semibold tabular-nums">
                      {formatMoney(toCents(imprint === "universidad" ? order.totalUniversidad : order.totalInstituto))}
                    </dd>
                  </div>
                ))}
              </dl>
              {Number(order.shippingUniversidad) > 0 ? (
                <p className="border-t border-primary/15 px-4 py-2.5 text-xs leading-5 text-muted-foreground">
                  Universidad incluye {formatMoney(toCents(order.shippingUniversidad))} de envío.
                </p>
              ) : null}
            </section>
          ) : null}

          <section aria-labelledby="tracking-history" className="rounded-sm border border-border">
            <h2 id="tracking-history" className="border-b border-border bg-muted/45 px-4 py-3 text-sm font-semibold">
              Avances de tu pedido
            </h2>
            {events.length ? (
              <ol
                tabIndex={0}
                aria-label="Avances de tu pedido"
                className="max-h-64 divide-y divide-border overflow-y-auto overscroll-contain px-4 outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-primary"
              >
                {events.slice(0, 12).map((event, index) => (
                  <li key={index} className="py-3">
                    <p className="break-words text-xs font-medium leading-5">{event.detail}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{dateFormat.format(event.createdAt)}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="p-4 text-xs leading-5 text-muted-foreground">Aquí aparecerán los avances de tu pedido.</p>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
