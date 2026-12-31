import { withReadDatabase } from "@/db";
import {
  books,
  campuses,
  orderActivity,
  orderItems,
  orders,
  paymentReceipts,
  paymentUploads,
  pickupEvidence,
} from "@/db/schema";
import type { AuthorizedActor } from "@/modules/access/domain/policy";
import { resolveOrderLocation } from "@/modules/orders/data/location";
import { filterSchema } from "@/modules/orders/domain/management";
import { unpaidCutoff } from "@/modules/orders/domain/unpaid";
import { and, asc, count, desc, eq, ilike, inArray, isNull, lte, ne, notInArray, or, sql } from "drizzle-orm";
import "server-only";
import type { z } from "zod";

// SQL counterpart of isUnpaidOverdue.
function unpaidOverdue() {
  const cutoff = unpaidCutoff();
  return and(
    eq(orders.orderStatus, "PENDIENTE_PAGO"),
    notInArray(orders.paymentStatusUniversidad, ["EN_REVISION", "VERIFICADO"]),
    notInArray(orders.paymentStatusInstituto, ["EN_REVISION", "VERIFICADO"]),
    lte(orders.createdAt, cutoff),
    or(
      and(ne(orders.paymentStatusUniversidad, "RECHAZADO"), ne(orders.paymentStatusInstituto, "RECHAZADO")),
      lte(orders.updatedAt, cutoff),
    ),
  );
}

export async function unpaidStockSummary() {
  return withReadDatabase(async (db) => {
    const [summary] = await db
      .select({
        orders: sql<number>`count(DISTINCT ${orderItems.orderId})::int`,
        units: sql<number>`coalesce(sum(${orderItems.quantity}), 0)::int`,
      })
      .from(orderItems)
      .where(inArray(orderItems.orderId, db.select({ id: orders.id }).from(orders).where(unpaidOverdue())));
    return summary;
  });
}

export async function listOrdersRecord(filters: z.infer<typeof filterSchema>, actor: AuthorizedActor) {
  return withReadDatabase(async (db) => {
    const numberQuery = /^\d+(?:-\d{4})?$/.test(filters.q) ? filters.q.replace(/^0+(?=\d)/, "") : null;
    const digits = filters.q.replace(/\D/g, "");
    const phoneSearch = digits.length >= 6 && /^[+\d ()-]+$/.test(filters.q);
    const term = `%${filters.q.replace(/[\\%_]/g, "\\$&")}%`;
    const condition = and(
      filters.owner === "mine"
        ? eq(orders.assignedTo, actor.userId)
        : filters.owner === "unassigned"
          ? and(isNull(orders.assignedTo), ne(orders.orderStatus, "ENTREGADO"), ne(orders.orderStatus, "CANCELADO"))
          : undefined,
      filters.q
        ? or(
            ilike(orders.orderNumber, term),
            numberQuery
              ? numberQuery.includes("-")
                ? eq(orders.orderNumber, numberQuery)
                : sql`split_part(${orders.orderNumber}, '-', 1) = ${numberQuery}`
              : undefined,
            ilike(orders.customerName, term),
            ilike(orders.customerEmail, term),
            ilike(orders.assignedName, term),
            ilike(orders.customerDocument, term),
            ilike(orders.billingRuc, term),
            phoneSearch
              ? sql`regexp_replace(${orders.customerPhone}, '[^0-9]', '', 'g') LIKE ${`%${digits}%`}`
              : undefined,
          )
        : undefined,
      filters.status === "SIN_PAGO"
        ? unpaidOverdue()
        : filters.status
          ? eq(orders.orderStatus, filters.status)
          : undefined,
    );
    const [rows, totals] = await Promise.all([
      db
        .select({
          id: orders.id,
          number: orders.orderNumber,
          name: orders.customerName,
          customerType: orders.customerType,
          total: orders.total,
          status: orders.orderStatus,
          universidad: orders.paymentStatusUniversidad,
          instituto: orders.paymentStatusInstituto,
          assignedTo: orders.assignedTo,
          assignedName: orders.assignedName,
          delivery: orders.deliveryType,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .where(condition)
        .orderBy(
          (filters.dir === "asc" ? asc : desc)(
            {
              number: sql`ROW(split_part(${orders.orderNumber}, '-', 2)::int, split_part(${orders.orderNumber}, '-', 1)::int)`,
              customer: orders.customerName,
              manager: orders.assignedName,
              delivery: orders.deliveryType,
              status: sql`CASE WHEN ${orders.orderStatus} <> 'PENDIENTE_PAGO' THEN ${orders.orderStatus}::text WHEN ${orders.paymentStatusUniversidad} = 'EN_REVISION' OR ${orders.paymentStatusInstituto} = 'EN_REVISION' THEN 'EN_REVISION' WHEN ${orders.paymentStatusUniversidad} = 'RECHAZADO' OR ${orders.paymentStatusInstituto} = 'RECHAZADO' THEN 'RECHAZADO' ELSE ${orders.orderStatus}::text END`,
              amount: orders.total,
              date: orders.createdAt,
              audience: orders.customerType,
            }[filters.sort],
          ),
          desc(orders.id),
        )
        .limit(20)
        .offset((filters.page - 1) * 20),
      db.select({ total: count() }).from(orders).where(condition),
    ]);
    const visibleRows = rows.map((row) => {
      const attentionStatus: typeof row.status | "EN_REVISION" | "RECHAZADO" =
        row.status !== "PENDIENTE_PAGO"
          ? row.status
          : [row.universidad, row.instituto].includes("EN_REVISION")
            ? "EN_REVISION"
            : [row.universidad, row.instituto].includes("RECHAZADO")
              ? "RECHAZADO"
              : row.status;
      return { ...row, attentionStatus };
    });
    return { rows: visibleRows, total: totals[0].total, actorId: actor.userId };
  });
}

export async function orderDetailRecord(id: string) {
  return withReadDatabase(async (db) => {
    const [record] = await db
      .select({ order: orders, campus: campuses })
      .from(orders)
      .leftJoin(campuses, eq(orders.deliveryCampus, campuses.id))
      .where(eq(orders.id, id));
    if (!record) return null;
    const order = resolveOrderLocation(record.order, record.campus);
    const [items, receipts, activity, notes, evidence] = await Promise.all([
      db
        .select({
          id: orderItems.id,
          title: sql<string>`coalesce(${orderItems.bookTitle}, ${books.title})`,
          code: sql<string>`coalesce(${orderItems.bookCode}, ${books.inventoryCode})`,
          imprint: orderItems.publisherImprint,
          price: orderItems.unitPrice,
          basePrice: orderItems.baseUnitPrice,
          discountPercent: orderItems.discountPercent,
          quantity: orderItems.quantity,
          subtotal: orderItems.subtotal,
        })
        .from(orderItems)
        .innerJoin(books, eq(books.id, orderItems.bookId))
        .where(eq(orderItems.orderId, id))
        .orderBy(asc(orderItems.id)),
      db
        .select({ receipt: paymentReceipts, mimeType: paymentUploads.mimeType })
        .from(paymentReceipts)
        .leftJoin(paymentUploads, eq(paymentUploads.id, paymentReceipts.uploadId))
        .where(eq(paymentReceipts.orderId, id))
        .orderBy(desc(paymentReceipts.uploadedAt), desc(paymentReceipts.id)),
      db
        .select()
        .from(orderActivity)
        .where(and(eq(orderActivity.orderId, id), ne(orderActivity.eventType, "NOTA_INTERNA")))
        .orderBy(desc(orderActivity.createdAt))
        .limit(50),
      db
        .select({
          id: orderActivity.id,
          content: orderActivity.detail,
          author: orderActivity.actorName,
          createdAt: orderActivity.createdAt,
        })
        .from(orderActivity)
        .where(and(eq(orderActivity.orderId, id), eq(orderActivity.eventType, "NOTA_INTERNA")))
        .orderBy(desc(orderActivity.createdAt), desc(orderActivity.id))
        .limit(50),
      db
        .select()
        .from(pickupEvidence)
        .where(and(eq(pickupEvidence.orderId, id), sql`${pickupEvidence.uploadedAt} IS NOT NULL`))
        .orderBy(desc(pickupEvidence.uploadedAt), desc(pickupEvidence.id)),
    ]);
    return {
      order,
      items,
      receipts: receipts.map(({ receipt, mimeType }) => ({ ...receipt, mimeType })),
      activity,
      notes,
      evidence,
    };
  });
}
