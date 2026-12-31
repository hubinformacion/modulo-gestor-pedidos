import { withReadDatabase } from "@/db";
import { orderEmails, orderNotifications, orders } from "@/db/schema";
import type { BuyerMail } from "@/modules/orders/domain/buyer-mail";
import { and, desc, eq, notInArray } from "drizzle-orm";
import "server-only";

// COMPROBANTE_RECIBIDO only reaches managers; ASIGNADO is never sent.
export async function listBuyerMails(orderId: string): Promise<BuyerMail[]> {
  return withReadDatabase(async (db) => {
    const [notices, [first]] = await Promise.all([
      db
        .select({
          id: orderNotifications.id,
          event: orderNotifications.eventType,
          status: orderNotifications.status,
          createdAt: orderNotifications.createdAt,
        })
        .from(orderNotifications)
        .where(
          and(
            eq(orderNotifications.orderId, orderId),
            notInArray(orderNotifications.eventType, ["COMPROBANTE_RECIBIDO", "ASIGNADO"]),
          ),
        )
        .orderBy(desc(orderNotifications.createdAt), desc(orderNotifications.id)),
      db
        .select({ id: orderEmails.orderId, status: orderEmails.status, createdAt: orders.createdAt })
        .from(orderEmails)
        .innerJoin(orders, eq(orders.id, orderEmails.orderId))
        .where(eq(orderEmails.orderId, orderId)),
    ]);
    return first ? [...notices, { ...first, event: "PEDIDO_RECIBIDO" }] : notices;
  });
}
