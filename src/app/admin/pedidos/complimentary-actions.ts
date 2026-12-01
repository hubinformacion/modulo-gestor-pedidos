"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { withDatabase } from "@/db";
import { getAuthorizedSession } from "@/modules/access/application/session";
import { AccessError, canAttendOrders } from "@/modules/access/domain/policy";
import { getComplimentaryCatalog } from "@/modules/catalog/data/catalog";
import { getActiveCampuses } from "@/modules/settings/data/campuses-catalog";
import { createComplimentaryOrder } from "@/modules/orders/application/create";
import { deliverOrderEmail } from "@/modules/orders/application/email";
import { deliverTreasuryPaymentNotice } from "@/modules/orders/application/treasury-payment-email";
import { OrderInputError, type ComplimentaryOrderResult } from "@/modules/orders/domain/submission";
import { reportServerError } from "@/shared/logging/server-diagnostics";

export async function loadComplimentaryOrderFormAction() {
  try {
    const requestHeaders = await headers();
    const actor = await withDatabase((db) => getAuthorizedSession(db, requestHeaders));
    if (!canAttendOrders(actor)) throw new AccessError("FORBIDDEN");
    const [catalog, campuses] = await Promise.all([getComplimentaryCatalog(), getActiveCampuses()]);
    return { success: true as const, catalog, campuses };
  } catch (error) {
    if (!(error instanceof AccessError)) reportServerError("order.complimentary.form", error);
    return { success: false as const, message: error instanceof AccessError ? error.message : "No pudimos cargar el formulario. Intenta nuevamente." };
  }
}

export async function createComplimentaryOrderAction(input: unknown): Promise<ComplimentaryOrderResult> {
  try {
    const order = await createComplimentaryOrder(input, await headers());
    const { orderId, trackingToken } = order;
    if (!order.created) return { success: true, orderId };

    // Commit first so that the buyer thread and Treasury audit have stable references.
    const mailed = await deliverOrderEmail(trackingToken, null);
    const notices = await Promise.all(order.treasuryNotices.map((notice) => notice ? deliverTreasuryPaymentNotice(notice) : false));
    revalidatePath("/admin/pedidos");
    revalidatePath("/admin/inventario");
    revalidatePath("/pedido");
    const warning = [
      !mailed ? "No se confirmó la entrega del correo de registro al comprador." : "",
      notices.some((sent) => !sent) ? "Revisa el estado del aviso a Tesorería en Pagos." : "",
    ].filter(Boolean).join(" ");
    return { success: true, orderId, ...(warning ? { mailWarning: warning } : {}) };
  } catch (error) {
    if (!(error instanceof AccessError) && !(error instanceof OrderInputError)) reportServerError("order.complimentary.create", error);
    return { success: false, message: error instanceof AccessError || error instanceof OrderInputError
      ? error.message
      : "No pudimos confirmar el registro. Reintenta con los mismos datos para evitar duplicados." };
  }
}
