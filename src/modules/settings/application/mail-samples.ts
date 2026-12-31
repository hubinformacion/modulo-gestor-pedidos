import "server-only";
import type { MailSampleSelection } from "@/modules/settings/domain/mail-samples";
import type { EmailOrder } from "@/modules/orders/application/email-template";
import {
  buildOrderConfirmationContent,
  buildOrderUpdateContent,
  buildReceiptReviewContent,
} from "@/modules/orders/application/order-mail-content";
import { buildPickupSupportContent } from "@/modules/orders/application/pickup-mail-content";
import { buildTreasuryPaymentMail } from "@/modules/orders/application/treasury-payment-mail-content";
import { getMailLogoUrl } from "@/shared/config/mail";
import type { MailAttachment } from "@/integrations/email/types";

// Explicitly requested examples: no order, inventory, identity or Drive records.
const sampleDate = new Date("2026-11-10T15:00:00-05:00");
const logoCid = "mail-sample@preview.invalid";

function samplePdf(filename: string): MailAttachment {
  const stream = "BT /F1 16 Tf 50 780 Td (PRUEBA - DOCUMENTO FICTICIO SIN VALOR) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return { filename, mimeType: "application/pdf", content: Buffer.from(pdf) };
}

export async function buildMailSample(input: MailSampleSelection) {
  const mixed = input.variant === "mixto";
  const free = input.complimentary && (input.template === "PEDIDO_RECIBIDO" || input.template === "TESORERIA_EMISION");
  const instituto = input.variant === "instituto";
  const tracking: EmailOrder = {
    order: {
      orderNumber: "EJEMPLO-2026",
      createdAt: sampleDate,
      customerName: "Persona de ejemplo (ficticia)",
      orderType: mixed ? "mixto" : instituto ? "solo_instituto" : "solo_universidad",
      paymentStatusUniversidad: instituto ? "NO_APLICA" : "VERIFICADO",
      paymentStatusInstituto: !instituto && !mixed ? "NO_APLICA" : "VERIFICADO",
      totalUniversidad: free || instituto ? "0.00" : "50.00",
      totalInstituto: free || (!instituto && !mixed) ? "0.00" : "30.00",
      shippingCost: "0.00",
      isComplimentary: free,
      billingRuc: input.billing === "factura" ? "RUC FICTICIO" : null,
      deliveryType: input.delivery,
      courier: "Courier de ejemplo (ficticio)",
      deliveryZone: "lima_callao",
      deliveryAddress: "Dirección de ejemplo · sin ubicación real",
      deliveryLibraryLocation: "Biblioteca de ejemplo (ficticia)",
      deliveryPickupHours: "Horario de ejemplo",
      pickupContactName: "Personal de ejemplo (ficticio)",
      deliveryMapUrl: "",
    },
  };
  let content: { subject: string; html: string; text: string };
  let attachments: MailAttachment[] = [];
  if (input.template === "PEDIDO_RECIBIDO") {
    content = buildOrderConfirmationContent(tracking, "#", logoCid);
    if (!free) attachments = [samplePdf(`guia_pago_${input.variant}_EJEMPLO.pdf`)];
  } else if (input.template === "COMPROBANTE_RECIBIDO") {
    content = buildReceiptReviewContent(tracking.order.orderNumber, mixed, "#", logoCid, sampleDate);
  } else if (input.template === "TESORERIA_EMISION") {
    const imprint = instituto ? "instituto" : "universidad";
    const invoice = input.billing === "factura";
    const hasFreight = !free && input.delivery === "delivery" && !instituto;
    content = buildTreasuryPaymentMail({
      isComplimentary: free,
      deliveryType: input.delivery,
      deliveryAddress: tracking.order.deliveryAddress,
      customerEmail: "comprador@example.invalid",
      customerPhone: "TELÉFONO FICTICIO",
      customerName: tracking.order.customerName,
      customerDocument: "DOCUMENTO FICTICIO",
      billingRuc: invoice ? "RUC FICTICIO" : null,
      billingBusinessName: invoice ? "Razón social de ejemplo (ficticia)" : null,
      billingAddress: invoice ? "Dirección fiscal de ejemplo (ficticia)" : null,
      items: [
        {
          title: "Publicación de ejemplo (ficticia)",
          quantity: 2,
          unitPrice: free ? "0.00" : "25.00",
          subtotal: free ? "0.00" : "50.00",
        },
      ],
      subtotal: free ? "0.00" : "50.00",
      shipping: hasFreight ? "15.00" : "0.00",
      total: free ? "0.00" : hasFreight ? "65.00" : "50.00",
      logoCid,
    });
    if (!free) attachments = [samplePdf(`voucher_${imprint}_EJEMPLO.pdf`)];
  } else if (input.template === "APOYO_RECOJO") {
    content = buildPickupSupportContent(
      {
        orderNumber: tracking.order.orderNumber,
        deliveryRecipient: "Persona de ejemplo (ficticia)",
        deliveryRecipientDocument: "DOCUMENTO FICTICIO",
        customerDocument: "DOCUMENTO FICTICIO",
        deliveryRecipientPhone: "TELÉFONO FICTICIO",
        customerPhone: "TELÉFONO FICTICIO",
        deliveryAddress: tracking.order.deliveryAddress,
        deliveryLibraryLocation: tracking.order.deliveryLibraryLocation,
        deliveryPickupHours: tracking.order.deliveryPickupHours,
      },
      [{ title: "Publicación de ejemplo (ficticia)", quantity: 2 }],
      "Personal de ejemplo (ficticio)",
      logoCid,
    );
  } else {
    const eventType =
      input.template === "ANULADO"
        ? "CANCELADO"
        : input.template === "DOCUMENTOS_CORREGIDOS"
          ? "DOCUMENTOS_VENTA"
          : input.template;
    const number = input.billing === "factura" ? "F001" : "B001";
    const correction = input.template === "DOCUMENTOS_CORREGIDOS";
    const numbers =
      eventType === "DOCUMENTOS_VENTA"
        ? {
            ...(!instituto ? { numberUniversidad: `${number}-${correction ? "21" : "20"}` } : {}),
            ...(instituto || mixed ? { numberInstituto: `${number}-${correction ? "23" : "22"}` } : {}),
          }
        : {};
    content = buildOrderUpdateContent(
      tracking,
      {
        id: "ejemplo",
        eventType,
        publisherImprint: instituto ? "instituto" : "universidad",
        createdAt: sampleDate,
        payload: {
          scope: mixed ? "pedido" : "",
          orderStatus: "EN_PREPARACION",
          deliveryType: input.delivery,
          deliveryZone: "lima_callao",
          courier: "Courier de ejemplo (ficticio)",
          trackingCode: "GUÍA FICTICIA",
          reason: "Motivo de ejemplo para revisar la comunicación.",
          source: input.template === "ANULADO" ? "gestor" : "comprador",
          correction: String(correction),
          ...numbers,
        },
      },
      "#",
      logoCid,
    );
  }
  const banner =
    '<p style="padding:12px;background:#fff4cc;color:#332900;font-family:Arial,sans-serif">PRUEBA · Información ficticia. Sin pedido real. Enlaces desactivados.</p>';
  // Keep CID for Gmail test sends; the preview action swaps only this known logo.
  const html = content.html
    .replace(/<body([^>]*)>/i, `<body$1>${banner}`)
    .replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_, attributes: string, label: string) => {
      const style = attributes.match(/\sstyle="([^"]*)"/i)?.[1] ?? "";
      return `<span style="${style}">${label}</span>`;
    });
  return { ...content, html, text: `PRUEBA · Información ficticia. Sin pedido real.\n${content.text}`, attachments };
}

export function mailSamplePreviewHtml(html: string) {
  return html.replaceAll(`cid:${logoCid}`, getMailLogoUrl());
}
