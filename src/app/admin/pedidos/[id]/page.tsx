import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { asc, eq } from "drizzle-orm";
import { ArrowLeft, ArrowUpRight, FileText } from "lucide-react";
import { z } from "zod";

import { withReadDatabase } from "@/db";
import { pickupContacts, pickupNotifications } from "@/db/schema";
import { ImprintBadge } from "@/components/catalog/imprint-badge";
import { BuyerMailStatus } from "@/components/orders/management/buyer-mail-status";
import { CancelOrderControls } from "@/components/orders/cancel-order-controls";
import { AttachmentPreview } from "@/components/orders/management/attachment-preview";
import { AttentionTabs } from "@/components/orders/management/attention-tabs";
import { InternalNoteComposer } from "@/components/orders/management/internal-note-composer";
import { AssignmentControls, DispatchControls, PaymentReview } from "@/components/orders/management/order-controls";
import { StatusBadge } from "@/components/orders/management/status-badge";
import { TreasuryPaymentNoticeStatus } from "@/components/orders/management/treasury-payment-notice-status";
import { PurchaseDetail } from "@/components/orders/purchase-detail";
import { AdminSaleDocument } from "@/components/orders/sale-documents";
import { AuxiliaryPanels } from "@/components/workspace/auxiliary-panels";
import { SortableTable } from "@/components/workspace/sortable-table";
import { requirePageAccess } from "@/modules/access/application/session";
import { canAttendOrders } from "@/modules/access/domain/policy";
import { orderDetail } from "@/modules/orders/application/queries";
import { listBuyerMails } from "@/modules/orders/data/buyer-mails";
import { latestMailFailed } from "@/modules/orders/domain/buyer-mail";
import { isUnpaidOverdue, unpaidAfterDays } from "@/modules/orders/domain/unpaid";
import { adminSaleDocuments } from "@/modules/orders/data/sale-documents";
import { listTreasuryPaymentNoticeStatuses } from "@/modules/orders/data/treasury-payment-notices";
import { centsToDecimal, formatMoney, toCents } from "@/modules/orders/domain/money";
import { formatOrderNumber } from "@/modules/orders/domain/number";
import { imprintNames } from "@/modules/orders/domain/types";

export const metadata: Metadata = {
  title: "Atención del pedido",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export const maxDuration = 180;

const dateFormat = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Lima",
});
const supportNoticeLabels: Record<string, string> = {
  ENVIADO: "Enviado",
  ERROR: "No se pudo enviar",
  OMITIDO: "Omitido",
};
const linkClass =
  "inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline";

const sectionClass = "min-w-0 border-t border-border pt-4";
const taskClass = "min-w-0 rounded-[4px] border border-border bg-muted/60 px-4 py-4 sm:px-5";

function StepHeading({ title, instruction }: { title: string; instruction: string }) {
  return (
    <header>
      <h2 className="text-xl font-semibold tracking-[-0.025em]">{title}</h2>
      <p className="mt-1.5 max-w-prose text-sm leading-5 text-muted-foreground">{instruction}</p>
    </header>
  );
}

function StepLayout({ children, context, label }: { children: ReactNode; context?: ReactNode; label: string }) {
  const columns = context ? "@min-[45rem]/order:grid-cols-[minmax(0,1fr)_minmax(14rem,clamp(14rem,28cqi,18rem))]" : "";
  return (
    <div className={`grid min-w-0 items-start gap-x-8 gap-y-6 ${columns}`}>
      <div className="grid min-w-0 gap-5">{children}</div>
      {context ? (
        <aside
          aria-label={label}
          className="grid min-w-0 content-start gap-4 border-t border-border pt-5 @min-[45rem]/order:border-l @min-[45rem]/order:border-t-0 @min-[45rem]/order:pl-5 @min-[45rem]/order:pt-0"
        >
          {context}
        </aside>
      ) : null}
    </div>
  );
}

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="min-w-0 divide-y divide-border">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="grid min-w-0 grid-cols-[minmax(5rem,.8fr)_minmax(0,1.2fr)] items-start gap-2 py-2 first:pt-0 last:pb-0"
        >
          <dt className="text-xs leading-5 text-muted-foreground">{label}</dt>
          <dd className="min-w-0 break-words text-xs font-medium leading-5">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageAccess();
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) notFound();
  const detail = await orderDetail(parsed.data);
  if (!detail) notFound();

  const { order, items, receipts, activity, notes, evidence } = detail;
  const delivery = order.deliveryType === "delivery";
  const cancelled = order.orderStatus === "CANCELADO";
  const delivered = order.orderStatus === "ENTREGADO";
  const closed = delivered || cancelled;
  const canAttend = canAttendOrders(actor);
  const mine = canAttend && order.assignedTo === actor.userId;
  const canDispatch = mine && order.orderStatus === "EN_PREPARACION";
  const canDeliver = mine && order.orderStatus === "DESPACHADO";
  const version = order.updatedAt.toISOString();

  const applicable = (["universidad", "instituto"] as const).flatMap((imprint) => {
    const status = imprint === "universidad" ? order.paymentStatusUniversidad : order.paymentStatusInstituto;
    if (status === "NO_APLICA") return [];
    return [
      {
        imprint,
        status,
        amount: imprint === "universidad" ? order.totalUniversidad : order.totalInstituto,
        reason: imprint === "universidad" ? order.rejectionUniversidad : order.rejectionInstituto,
        files: receipts.filter((file) => file.publisherImprint === imprint),
      },
    ];
  });
  const allVerified = applicable.length > 0 && applicable.every(({ status }) => status === "VERIFICADO");
  const progress =
    delivered || order.orderStatus === "DESPACHADO" || order.dispatchedAt
      ? 3
      : allVerified || order.orderStatus === "EN_PREPARACION"
        ? 2
        : order.assignedTo
          ? 1
          : 0;
  const current = !closed && !order.assignedTo ? 0 : progress;

  const [supportContacts, supportNotice, treasuryNotices, saleDocuments, buyerMails] = await Promise.all([
    canDispatch && !delivery
      ? withReadDatabase((db) =>
          db
            .select({ id: pickupContacts.id, name: pickupContacts.name })
            .from(pickupContacts)
            .where(eq(pickupContacts.status, "ACTIVO"))
            .orderBy(asc(pickupContacts.name)),
        )
      : [],
    order.pickupContactName
      ? withReadDatabase(async (db) => {
          const [notice] = await db
            .select({ status: pickupNotifications.status })
            .from(pickupNotifications)
            .where(eq(pickupNotifications.orderId, order.id))
            .limit(1);
          return notice;
        })
      : undefined,
    listTreasuryPaymentNoticeStatuses(order.id),
    adminSaleDocuments(order.id, actor),
    listBuyerMails(order.id),
  ]);
  const unpaidOverdue = isUnpaidOverdue(order);
  const heldUnits = items.reduce((sum, item) => sum + item.quantity, 0);

  const assignedLabel = order.assignedName || (order.assignedTo ? "Gestor asignado" : "Por asignar");
  const waitingForManager = !canAttend
    ? "Tu cuenta permite consultar este pedido."
    : order.assignedTo
      ? "El gestor asignado registra este paso."
      : "Toma la atención del pedido en el paso 1 para continuar.";
  const canCancel = mine && (order.orderStatus === "PENDIENTE_PAGO" || order.orderStatus === "EN_PREPARACION");
  const deliveryAddressParts = [order.deliveryDistrict, order.deliveryProvince, order.deliveryDepartment].filter(
    Boolean,
  );
  const canReview = mine && order.orderStatus === "PENDIENTE_PAGO";
  const invoice = Boolean(order.billingRuc);
  const fiscalLabel = invoice ? "Factura" : "Boleta";
  const paymentInstruction = cancelled
    ? "Consulta los comprobantes registrados antes de la anulación."
    : !mine && !closed
      ? waitingForManager
      : order.isComplimentary || allVerified
        ? "Consulta el aviso a Tesorería y la emisión de cada sello."
        : "Revisa el comprobante más reciente de cada sello antes de verificar el pago.";
  const deliveryInstruction = delivered
    ? "La entrega quedó confirmada."
    : cancelled
      ? "La entrega quedó cancelada."
      : canDeliver
        ? delivery
          ? "Confirma la entrega cuando el comprador reciba las publicaciones."
          : "Confirma la entrega cuando el comprador recoja las publicaciones."
        : order.orderStatus === "DESPACHADO"
          ? waitingForManager
          : "Registra la salida en Distribución para habilitar la confirmación de entrega.";

  const deliveryFacts: [string, ReactNode][] = [];
  if (order.dispatchedAt)
    deliveryFacts.push([delivery ? "Salida" : "Disponible desde", dateFormat.format(order.dispatchedAt)]);
  if (order.deliveredAt) deliveryFacts.push(["Entregado el", dateFormat.format(order.deliveredAt)]);
  if (order.courier) deliveryFacts.push(["Courier", order.courier]);
  if (order.shippingTrackingCode) deliveryFacts.push(["Guía", order.shippingTrackingCode]);
  if (order.pickupContactName) {
    deliveryFacts.push(
      [
        "Apoyo para el recojo",
        <>
          {order.pickupContactName}
          {order.pickupContactEmail ? (
            <span className="block font-normal text-muted-foreground">{order.pickupContactEmail}</span>
          ) : null}
        </>,
      ],
      ["Aviso al apoyo", supportNoticeLabels[supportNotice?.status ?? ""] ?? "Registrado"],
    );
  }

  function receiptRow(file: (typeof receipts)[number]) {
    return (
      <li key={file.id} className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <a
              href={file.driveViewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="wrap-anywhere text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              {file.fileName}
            </a>
            <p className="text-xs leading-5 text-muted-foreground">{dateFormat.format(file.uploadedAt)}</p>
          </div>
        </div>
        <AttachmentPreview
          kind="comprobante"
          orderId={order.id}
          fileId={file.id}
          name={file.fileName}
          mimeType={file.mimeType}
        />
      </li>
    );
  }

  const showDeliverySummary = deliveryFacts.length > 0 || Boolean(order.shippingTrackingUrl);
  const deliveryEvidence = canDeliver ? evidence.slice(1) : evidence;
  const takingAttention = canAttend && !closed && !order.assignedTo;
  const purchaseTotals = {
    subtotal: centsToDecimal(toCents(order.subtotalUniversidad) + toCents(order.subtotalInstituto)),
    shipping: order.shippingCost,
    total: order.total,
    discountTotal: order.discountTotal,
    couponCode: order.couponCode,
  };
  const panels = [
    <StepLayout
      key="attention"
      label="Datos del comprador"
      context={
        <>
          <section aria-labelledby="order-customer" className="min-w-0">
            <h3 id="order-customer" className="text-sm font-semibold">
              Comprador
            </h3>
            <p className="mb-3 mt-1 text-xs text-muted-foreground">
              {order.customerType === "comunidad_continental" ? "Comunidad Continental" : "Público general"}
            </p>
            <Facts
              rows={[
                ["Nombre", order.customerName],
                ["Documento", order.customerDocument],
                ["Correo", order.customerEmail],
                ["Celular", order.customerPhone],
              ]}
            />
          </section>
          {order.billingRuc ? (
            <section aria-labelledby="order-billing" className={sectionClass}>
              <h3 id="order-billing" className="mb-3 text-sm font-semibold">
                Datos de facturación
              </h3>
              <Facts
                rows={[
                  ["Razón social", order.billingBusinessName],
                  ["RUC", order.billingRuc],
                  ["Dirección fiscal", order.billingAddress || "Sin dirección registrada"],
                ]}
              />
            </section>
          ) : null}
          <BuyerMailStatus mails={buyerMails} />
        </>
      }
    >
      <StepHeading
        title="Atención del pedido"
        instruction={
          closed
            ? "Consulta quién atendió el pedido y la información registrada."
            : !canAttend
              ? waitingForManager
              : mine
                ? order.isComplimentary
                  ? "Revisa los datos y continúa en Distribución."
                  : "Revisa la compra y continúa en Pagos cuando llegue el comprobante."
                : order.assignedTo
                  ? "Consulta los datos de compra y el responsable."
                  : "Asigna un responsable para revisar los comprobantes y registrar la salida."
        }
      />
      <section
        aria-labelledby="order-assignee"
        className={`${takingAttention ? taskClass : "min-w-0 border-y border-border py-4"} flex flex-wrap items-center justify-between gap-x-5 gap-y-3`}
      >
        <div className="min-w-0">
          <h3 id="order-assignee" className="text-xs font-medium text-muted-foreground">
            Responsable del pedido
          </h3>
          <p className="mt-0.5 break-words text-sm font-semibold">{assignedLabel}</p>
          {order.assignedAt ? (
            <p className="mt-0.5 text-xs text-muted-foreground">Desde {dateFormat.format(order.assignedAt)}</p>
          ) : null}
        </div>
        {canAttend && !closed && (!order.assignedTo || mine) ? (
          <div className="flex flex-wrap items-start gap-2">
            <AssignmentControls
              id={order.id}
              version={version}
              assigned={Boolean(order.assignedTo)}
              mine={mine}
              closed={closed}
            />
            {canCancel ? (
              <CancelOrderControls
                mode="gestor"
                reference={order.id}
                version={version}
                hasPayment={receipts.length > 0}
              />
            ) : null}
          </div>
        ) : null}
      </section>
      <PurchaseDetail items={items} totals={purchaseTotals} />
    </StepLayout>,

    <div key="payments" className="grid min-w-0 gap-4">
      <StepHeading title="Pagos del pedido" instruction={paymentInstruction} />
      {applicable.map(({ imprint, status, amount, files, reason }) => {
        const latest = files[0];
        const review = canReview && status === "EN_REVISION" && latest;
        const issuance = saleDocuments.issuances.find((item) => item.publisherImprint === imprint);
        const notice = treasuryNotices.find((item) => item.publisherImprint === imprint);
        return (
          <section
            key={imprint}
            aria-label={`Pago de ${imprintNames[imprint]}`}
            className="min-w-0 rounded-[4px] border border-border"
          >
            <header className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-border bg-muted/50 px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3>
                  <ImprintBadge imprint={imprint} />
                </h3>
                {order.isComplimentary ? (
                  <span className="rounded-[4px] bg-secondary px-2 py-1 text-xs font-medium text-primary">
                    Sin costo
                  </span>
                ) : (
                  <StatusBadge status={status} />
                )}
              </div>
              <dl className="flex items-baseline gap-2">
                <dt className="text-xs text-muted-foreground">Importe</dt>
                <dd className="text-base font-semibold tabular-nums">{formatMoney(toCents(amount))}</dd>
              </dl>
            </header>
            <div className="grid min-w-0 @min-[39rem]/order:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <section
                aria-labelledby={`latest-receipt-${imprint}`}
                className="grid min-w-0 content-start gap-3 p-4 sm:px-5"
              >
                <h4 id={`latest-receipt-${imprint}`} className="text-sm font-semibold">
                  Comprobante del comprador
                </h4>
                {latest ? (
                  <ul className="rounded-[4px] border border-border">{receiptRow(latest)}</ul>
                ) : (
                  <p className="text-xs leading-5 text-muted-foreground">
                    {order.isComplimentary
                      ? "Este pedido no requiere un comprobante de depósito."
                      : "El comprador aún no adjunta un comprobante."}
                  </p>
                )}
                {review && !order.isComplimentary ? (
                  <PaymentReview id={order.id} imprint={imprint} receiptId={review.id} />
                ) : null}
                {reason ? (
                  <p className="wrap-anywhere rounded-[4px] bg-rose-50 px-3 py-2 text-xs leading-5 text-rose-800">
                    <span className="font-medium">Motivo de rechazo:</span> {reason}
                  </p>
                ) : null}
                {files.length > 1 ? (
                  <details className="min-w-0">
                    <summary className="cursor-pointer py-2 text-xs font-medium text-primary">
                      Otros comprobantes ({files.length - 1})
                    </summary>
                    <ul className="divide-y divide-border rounded-[4px] border border-border">
                      {files.slice(1).map(receiptRow)}
                    </ul>
                  </details>
                ) : null}
              </section>
              <section
                aria-labelledby={`fiscal-document-${imprint}`}
                className="grid min-w-0 content-start gap-3 border-t border-border p-4 sm:px-5 @min-[39rem]/order:border-l @min-[39rem]/order:border-t-0"
              >
                <h4 id={`fiscal-document-${imprint}`} className="text-sm font-semibold">
                  {fiscalLabel}
                </h4>
                {issuance ? (
                  <AdminSaleDocument
                    issuance={issuance}
                    documents={saleDocuments.documents}
                    confirmedIds={saleDocuments.confirmedIds}
                    canEdit={saleDocuments.canEdit}
                    invoice={invoice}
                  />
                ) : (
                  <p className="text-xs leading-5 text-muted-foreground">
                    {cancelled ? "Sin emisión registrada." : "El registro del número se habilita al verificar el pago."}
                  </p>
                )}
                <TreasuryPaymentNoticeStatus notice={notice} cancelled={cancelled} />
              </section>
            </div>
          </section>
        );
      })}
    </div>,

    <StepLayout
      key="distribution"
      label="Destino y destinatario"
      context={
        <>
          <section aria-labelledby="order-destination" className="min-w-0">
            <h3 id="order-destination" className="text-sm font-semibold">
              {delivery ? "Destino del envío" : "Lugar de recojo"}
            </h3>
            <address className="mt-2 space-y-1 break-words text-sm not-italic leading-5">
              <p className="font-medium">{order.deliveryAddress}</p>
              {!delivery && order.deliveryLibraryLocation ? <p>{order.deliveryLibraryLocation}</p> : null}
              {!delivery && order.deliveryPickupHours ? <p>{order.deliveryPickupHours}</p> : null}
              {deliveryAddressParts.length ? (
                <p className="text-muted-foreground">{deliveryAddressParts.join(", ")}</p>
              ) : null}
              {order.deliveryReference ? (
                <p className="text-muted-foreground">Referencia: {order.deliveryReference}</p>
              ) : null}
              {order.deliveryMapUrl ? (
                <a href={order.deliveryMapUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  Abrir mapa <ArrowUpRight aria-hidden="true" className="size-3.5" />
                </a>
              ) : null}
            </address>
          </section>
          <section aria-labelledby="order-recipient" className={sectionClass}>
            <h3 id="order-recipient" className="mb-3 text-sm font-semibold">
              {delivery ? "Quién recibe" : "Quién recoge"}
            </h3>
            <Facts
              rows={[
                ["Nombre", order.deliveryRecipient],
                ["Documento", order.deliveryRecipientDocument ?? order.customerDocument],
                ["Celular", order.deliveryRecipientPhone ?? order.customerPhone],
              ]}
            />
          </section>
        </>
      }
    >
      <StepHeading
        title="Distribución"
        instruction={
          canDispatch
            ? delivery
              ? "Prepara las publicaciones y registra el courier cuando las despaches."
              : "Prepara las publicaciones y avisa cuando estén disponibles en la biblioteca."
            : cancelled
              ? "El pedido fue cancelado antes de completar la distribución."
              : order.dispatchedAt
                ? `Salida registrada el ${dateFormat.format(order.dispatchedAt)}.`
                : !allVerified
                  ? "La salida se habilita cuando todos los pagos estén verificados."
                  : waitingForManager
        }
      />
      {canDispatch ? (
        <section aria-labelledby="order-dispatch" className={taskClass}>
          <h3 id="order-dispatch" className="text-base font-semibold">
            {delivery ? "Registrar envío" : "Registrar disponibilidad para recojo"}
          </h3>
          <DispatchControls
            id={order.id}
            version={version}
            status="EN_PREPARACION"
            supportContacts={supportContacts}
            delivery={delivery}
            initialCourier={order.courier ?? ""}
            initialCode={order.shippingTrackingCode ?? ""}
            initialUrl={order.shippingTrackingUrl ?? ""}
          />
        </section>
      ) : null}
      <section aria-labelledby="order-packing" className={sectionClass}>
        <h3 id="order-packing" className="text-base font-semibold">
          Publicaciones a preparar
        </h3>
        <div
          className="mt-3 overflow-x-auto rounded-[4px] border border-border focus-visible:outline-primary"
          role="region"
          aria-label="Tabla de publicaciones a preparar"
          tabIndex={0}
        >
          <SortableTable className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted">
              <tr>
                {["Código", "Publicación", "Cantidad", "Sello"].map((label) => (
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
                  <th scope="row" className="px-3 py-2 text-sm font-medium leading-5">
                    {item.title}
                  </th>
                  <td className="px-3 py-2 tabular-nums">{item.quantity}</td>
                  <td className="px-3 py-2">
                    <ImprintBadge imprint={item.imprint} />
                  </td>
                </tr>
              ))}
            </tbody>
          </SortableTable>
        </div>
      </section>
    </StepLayout>,

    <StepLayout
      key="delivery"
      label="Datos de seguimiento"
      context={
        showDeliverySummary ? (
          <section aria-labelledby="order-delivery-summary" className="min-w-0">
            <h3 id="order-delivery-summary" className="mb-3 text-sm font-semibold">
              {delivery ? "Seguimiento del envío" : "Seguimiento del recojo"}
            </h3>
            <Facts rows={deliveryFacts} />
            {order.shippingTrackingUrl ? (
              <a
                href={order.shippingTrackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`mt-3 ${linkClass}`}
              >
                Consultar envío <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </a>
            ) : null}
          </section>
        ) : undefined
      }
    >
      <StepHeading title="Entrega" instruction={deliveryInstruction} />
      {canDeliver ? (
        <section aria-labelledby="order-confirm-delivery" className={taskClass}>
          <h3 id="order-confirm-delivery" className="text-base font-semibold">
            Confirmar entrega
          </h3>
          <DispatchControls
            id={order.id}
            version={version}
            status="DESPACHADO"
            existingEvidenceId={evidence[0]?.id ?? null}
            delivery={delivery}
            initialCourier={order.courier ?? ""}
          />
        </section>
      ) : null}
      {deliveryEvidence.length ? (
        <section aria-labelledby="order-evidence" className={sectionClass}>
          <h3 id="order-evidence" className="text-base font-semibold">
            {canDeliver ? "Evidencias anteriores" : "Evidencia de entrega"}
          </h3>
          <ul className="mt-2 divide-y divide-border">
            {deliveryEvidence.map((file) => (
              <li key={file.id} className="min-w-0 py-2 last:pb-0">
                <a
                  href={file.driveViewUrl!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`break-words ${linkClass}`}
                >
                  {file.fileName}
                </a>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {file.actorName} · {dateFormat.format(file.confirmedAt ?? file.uploadedAt!)}
                </p>
                <AttachmentPreview
                  kind="evidencia"
                  orderId={order.id}
                  fileId={file.id}
                  name={file.fileName}
                  mimeType={file.mimeType}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </StepLayout>,
  ];

  const notesPanel = (
    <div className="space-y-3">
      {canAttend ? <InternalNoteComposer id={order.id} /> : null}
      {notes.length ? (
        <ol className="max-h-80 space-y-3 overflow-auto">
          {notes.map((note) => (
            <li key={note.id} className="rounded-md bg-muted/40 p-3">
              <p className="whitespace-pre-wrap break-words text-sm leading-5">{note.content}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {note.author || "Gestor"} · {dateFormat.format(note.createdAt)}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">Todavía no hay notas internas.</p>
      )}
    </div>
  );

  const historyPanel = activity.length ? (
    <ol
      tabIndex={0}
      aria-label="Historial de atención"
      className="max-h-80 space-y-3 overflow-y-auto overscroll-contain"
    >
      {activity.map((event) => (
        <li key={event.id} className="border-l border-border pl-3">
          <p className="text-sm leading-5">{event.detail.replace(/\s*\(revisión \d+\)\./gi, ".")}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {dateFormat.format(event.createdAt)} · {event.actorName || "Sistema"}
          </p>
        </li>
      ))}
    </ol>
  ) : (
    <p className="text-sm text-muted-foreground">Todavía no hay actividad registrada.</p>
  );

  return (
    <div data-order-refresh-finished={closed ? "true" : undefined} className="w-full min-w-0 space-y-6">
      <header>
        <Link href="/admin/pedidos" className={`mb-3 ${linkClass}`}>
          <ArrowLeft aria-hidden="true" className="size-4" /> Pedidos
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="page-heading">Pedido {formatOrderNumber(order.orderNumber)}</h1>
              <StatusBadge status={order.orderStatus} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Registrado el {dateFormat.format(order.createdAt)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/seguimiento/${order.trackingToken}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[4px] border border-border px-3 text-xs font-medium transition-colors hover:bg-muted sm:min-h-9"
            >
              Seguimiento <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </Link>
            <AuxiliaryPanels
              notes={notesPanel}
              history={historyPanel}
              notesCount={notes.length}
              historyCount={activity.length}
            />
          </div>
        </div>
        {cancelled && order.cancellationReason ? (
          <p className="mt-3 break-words rounded-md bg-rose-50 px-3 py-2 text-sm leading-5 text-rose-800">
            Motivo de la cancelación: {order.cancellationReason}
          </p>
        ) : null}
        {latestMailFailed(buyerMails) ? (
          <p className="mt-3 rounded-[4px] bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-900">
            El último correo no llegó a enviarse. Contacta al comprador y compártele su enlace de seguimiento.
          </p>
        ) : null}
        {unpaidOverdue ? (
          <p className="mt-3 rounded-[4px] bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-900">
            Lleva más de {unpaidAfterDays} días sin pago y retiene {heldUnits}{" "}
            {heldUnits === 1 ? "ejemplar" : "ejemplares"}. Contacta al comprador o anula el pedido desde Atención para
            devolver el stock.
          </p>
        ) : null}
      </header>
      <AttentionTabs
        current={current}
        progress={progress}
        outcome={cancelled ? "cancelled" : delivered ? "completed" : "active"}
        panels={panels}
      />
    </div>
  );
}
