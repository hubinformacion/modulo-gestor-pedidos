"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { withDatabase } from "@/db";
import { getAuthorizedSession } from "@/modules/access/application/session";
import { AccessError } from "@/modules/access/domain/policy";
import { deliverOrderEmail } from "@/modules/orders/application/email";
import { registerSaleNumber } from "@/modules/orders/application/sale-documents";
import { OperationError } from "@/modules/orders/domain/operation-error";
import { registerSaleNumberSchema } from "@/modules/orders/domain/sale-documents";
import { reportServerError } from "@/shared/logging/server-diagnostics";

export async function registerSaleNumberAction(input: unknown) {
  const parsed = registerSaleNumberSchema.safeParse(input);
  if (!parsed.success) return { success: false as const, message: parsed.error.issues[0].message };
  try {
    const requestHeaders = await headers();
    const actor = await withDatabase((db) => getAuthorizedSession(db, requestHeaders));
    const outcome = await registerSaleNumber(actor, parsed.data);
    const mailed = !outcome.notificationId || (await deliverOrderEmail(outcome.token, outcome.notificationId));
    revalidatePath(`/admin/pedidos/${outcome.orderId}`);
    revalidatePath(`/seguimiento/${outcome.token}`);
    return {
      success: true as const,
      message: "El número está disponible en el seguimiento del pedido.",
      ...(!mailed
        ? {
            mailWarning:
              "El comprador puede consultar el número en Seguimiento. El aviso por correo requiere atención manual.",
          }
        : {}),
    };
  } catch (error) {
    if (error instanceof AccessError || error instanceof OperationError)
      return { success: false as const, message: error.message };
    reportServerError("order.sale_documents.action", error);
    return { success: false as const, message: "No pudimos guardar el número. Actualiza el pedido y reintenta." };
  }
}
