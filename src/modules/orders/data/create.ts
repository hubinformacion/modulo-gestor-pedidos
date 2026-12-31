import type { Database } from "@/db";
import type { AuthorizedActor } from "@/modules/access/domain/policy";
import { assertOrderOperator } from "@/modules/access/data/transaction-access";
import { createSaleIssuance } from "@/modules/orders/data/sale-documents";
import { createTreasuryPaymentNotice } from "@/modules/orders/data/treasury-payment-notices";
import {
  bankAccounts,
  books,
  campuses,
  couponRedemptions,
  coupons,
  deliveryRates,
  orderActivity,
  orderCounters,
  orderEmails,
  orderItems,
  orders,
  paymentGuides,
} from "@/db/schema";
import { readPaymentGuide } from "@/modules/settings/data/payment-guides";
import { decoratePromotions, loadPromotionRules } from "@/modules/discounts/data/catalog";
import { assertCoupon } from "@/modules/discounts/domain/coupons";
import { admitOrder } from "@/modules/orders/data/admission";
import { campusMapUrls } from "@/modules/orders/domain/campus-map";
import { resolveLocation } from "@/modules/orders/domain/geography";
import { centsToDecimal } from "@/modules/orders/domain/money";
import {
  asComplimentaryBook,
  assertPayablePublicQuote,
  calculateQuote,
  complimentaryDeliveryRates,
  quoteStamp,
} from "@/modules/orders/domain/pricing";
import { consentVersion, OrderInputError, submissionSchema } from "@/modules/orders/domain/submission";
import { createOrderDraftSchema } from "@/modules/orders/domain/validation";
import { toPublicCampus } from "@/modules/settings/data/campuses-catalog";
import { ratesFromRows } from "@/modules/settings/data/delivery-rates";
import { bankAccountsFromRows } from "@/modules/settings/domain/bank-accounts";
import { and, asc, eq, inArray, notLike, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { createHash } from "node:crypto";
import "server-only";
import type { z } from "zod";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
type OrderCreation =
  | { kind: "public"; ready: boolean; requestHeaders: Pick<Headers, "get"> }
  | { kind: "complimentary"; actor: AuthorizedActor };

export async function createOrderRecord(
  tx: Transaction,
  data: z.infer<typeof submissionSchema>,
  draftHash: string,
  creation: OrderCreation,
) {
  const actor = creation.kind === "complimentary" ? creation.actor : null;
  await tx.execute(sql`SET LOCAL lock_timeout = '10s'`);
  await tx.execute(sql`SET LOCAL statement_timeout = '20s'`);
  if (actor) await assertOrderOperator(tx, actor);
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${data.requestId}))`);
  const [existing] = await tx
    .select({ id: orders.id, trackingToken: orders.trackingToken, draftHash: orders.draftHash })
    .from(orders)
    .where(eq(orders.requestId, data.requestId));
  if (existing) {
    if (existing.draftHash !== draftHash)
      throw new OrderInputError("Este intento ya corresponde a otro pedido. Recarga para iniciar uno nuevo.");
    return { orderId: existing.id, trackingToken: existing.trackingToken, created: false, treasuryNotices: [] };
  }
  const accounts = actor
    ? null
    : bankAccountsFromRows(
        await tx
          .select()
          .from(bankAccounts)
          .where(eq(bankAccounts.status, "ACTIVO"))
          .orderBy(asc(bankAccounts.id))
          .for("share"),
      );
  if (creation.kind === "public" && (!accounts || !creation.ready))
    throw new OrderInputError(
      "El registro de pedidos no está disponible temporalmente. Conserva tus datos e inténtalo más tarde.",
    );
  const rates = actor
    ? complimentaryDeliveryRates
    : ratesFromRows(await tx.select().from(deliveryRates).orderBy(asc(deliveryRates.zone)).for("share"));
  const {
    rows: [pricingClock],
  } = await tx.execute<{ at: string }>(sql`SELECT current_timestamp::text AS at`);
  const pricingAt = new Date(pricingClock.at);
  const promotionRules = actor ? [] : await loadPromotionRules(tx, pricingAt, true);
  // Lock in a fixed order: competing carts cannot oversell or deadlock on books.
  const catalog = await tx
    .select()
    .from(books)
    .where(
      and(
        inArray(
          books.id,
          data.cart.map((item) => item.bookId),
        ),
        eq(books.status, "ACTIVO"),
        notLike(books.inventoryCode, "DEMO-%"),
      ),
    )
    .orderBy(asc(books.id))
    .for("update");
  const activeCampuses = await tx
    .select()
    .from(campuses)
    .where(eq(campuses.status, "ACTIVO"))
    .orderBy(asc(campuses.id))
    .for("share");
  const validated = createOrderDraftSchema(catalog, activeCampuses.map(toPublicCampus)).safeParse(data);
  if (!validated.success) throw new OrderInputError(validated.error.issues[0]?.message ?? "Revisa tus datos.");
  const { cart, buyer, delivery } = validated.data;
  const pickupCampus =
    delivery.type === "recojo_campus" ? activeCampuses.find((campus) => campus.id === delivery.campus) : undefined;
  const [coupon] =
    !actor && data.couponCode
      ? await tx.select().from(coupons).where(eq(coupons.code, data.couponCode)).for("update")
      : [];
  if (!actor && data.couponCode) assertCoupon(coupon, buyer.type, pricingAt);
  const quote = calculateQuote(
    actor ? catalog.map(asComplimentaryBook) : decoratePromotions(catalog, promotionRules),
    cart,
    buyer.type,
    delivery,
    pricingAt.getTime(),
    rates,
    coupon ? { code: coupon.code, percent: coupon.percent, scope: coupon.scope, bookIds: coupon.bookIds } : null,
  );
  if (quote.shippingUnavailable)
    throw new OrderInputError("El delivery a esta zona no está disponible. Selecciona otra modalidad de entrega.");
  if (!quote.orderType || !quote.shippingKnown) throw new OrderInputError("Completa la entrega para continuar.");
  if (data.expectedQuote && data.expectedQuote !== quoteStamp(quote))
    throw new OrderInputError(
      "Los precios o promociones cambiaron. Actualiza los precios y revisa el resumen antes de enviar.",
    );
  if (creation.kind === "public") {
    assertPayablePublicQuote(quote);
    await admitOrder(tx, buyer.email, creation.requestHeaders);
  }
  const {
    rows: [clock],
  } = await tx.execute<{ year: number }>(
    sql`SELECT extract(year FROM current_timestamp AT TIME ZONE 'America/Lima')::int AS year`,
  );
  const year = clock.year;
  // UPSERT acquires the year's row lock. Rollback also rolls back its increment.
  const [counter] = await tx
    .insert(orderCounters)
    .values({ year, lastNumber: 1 })
    .onConflictDoUpdate({ target: orderCounters.year, set: { lastNumber: sql`${orderCounters.lastNumber} + 1` } })
    .returning();
  const university = quote.accounts.find((account) => account.imprint === "universidad");
  const institute = quote.accounts.find((account) => account.imprint === "instituto");
  const location = resolveLocation(delivery.district);
  const guide = actor ? null : await readPaymentGuide(quote.orderType);
  const guideHash = guide ? createHash("sha256").update(guide.content).digest("hex") : null;
  if (guide && guideHash) {
    await tx
      .insert(paymentGuides)
      .values({ hash: guideHash, contentBase64: guide.content.toString("base64") })
      .onConflictDoNothing();
  }
  const token = nanoid(32);
  const [order] = await tx
    .insert(orders)
    .values({
      requestId: data.requestId,
      draftHash,
      isComplimentary: Boolean(actor),
      consentAcceptedAt: new Date(),
      consentVersion,
      paymentAccounts: accounts,
      paymentGuideHash: guideHash,
      orderNumber: `${counter.lastNumber}-${year}`,
      trackingToken: token,
      orderType: quote.orderType,
      customerType: buyer.type,
      customerCampus: buyer.campus || null,
      customerName: buyer.name,
      customerEmail: buyer.email,
      customerPhone: buyer.phone,
      customerDocument: buyer.document,
      deliveryType: delivery.type,
      deliveryCampus: delivery.campus || null,
      deliveryZone: location?.zone ?? null,
      deliveryDepartment: location?.department.name ?? null,
      deliveryCity: location?.district.name ?? null,
      deliveryProvince: location?.province.name ?? null,
      deliveryDistrict: location?.district.name ?? null,
      deliveryUbigeo: delivery.district || null,
      deliveryLibraryLocation: pickupCampus?.libraryLocation ?? null,
      deliveryPickupHours: pickupCampus?.pickupHours ?? null,
      deliveryMapUrl: pickupCampus ? campusMapUrls(toPublicCampus(pickupCampus)).searchUrl : null,
      deliveryAddress: delivery.address,
      deliveryReference: delivery.reference || null,
      deliveryRecipient: delivery.recipient,
      deliveryRecipientType: delivery.recipientType,
      deliveryRecipientDocument: delivery.recipientDocument,
      deliveryRecipientPhone: delivery.recipientPhone,
      subtotalUniversidad: centsToDecimal(university?.subtotal ?? 0),
      subtotalInstituto: centsToDecimal(institute?.subtotal ?? 0),
      shippingCost: centsToDecimal(quote.shippingCost),
      shippingUniversidad: centsToDecimal(university?.shipping ?? 0),
      shippingInstituto: centsToDecimal(institute?.shipping ?? 0),
      totalUniversidad: centsToDecimal(university?.total ?? 0),
      totalInstituto: centsToDecimal(institute?.total ?? 0),
      total: centsToDecimal(quote.total),
      discountTotal: centsToDecimal(quote.discountTotal),
      ...(quote.couponApplied && coupon
        ? { couponId: coupon.id, couponCode: coupon.code, couponPercent: coupon.percent }
        : {}),
      billingRuc: buyer.billingRuc || null,
      billingBusinessName: buyer.billingBusinessName || null,
      billingAddress: buyer.billingAddress || null,
      paymentStatusUniversidad: university ? (actor ? "VERIFICADO" : "PENDIENTE") : "NO_APLICA",
      paymentStatusInstituto: institute ? (actor ? "VERIFICADO" : "PENDIENTE") : "NO_APLICA",
      ...(actor
        ? {
            orderStatus: "EN_PREPARACION" as const,
            assignedTo: actor.userId,
            assignedName: actor.name,
            assignedAt: new Date(),
          }
        : {}),
    })
    .returning({ id: orders.id });
  await tx.insert(orderItems).values(
    quote.lines.map((line) => ({
      orderId: order.id,
      bookId: line.book.id,
      bookTitle: line.book.title,
      bookCode: line.book.inventoryCode,
      publisherImprint: line.book.publisherImprint,
      baseUnitPrice: centsToDecimal(line.baseUnitPrice),
      discountPercent: line.discountPercent,
      promotionId: line.promotionId,
      promotionName: line.promotionName,
      unitPrice: centsToDecimal(line.unitPrice),
      quantity: line.quantity,
      subtotal: centsToDecimal(line.subtotal),
    })),
  );
  if (quote.couponApplied && coupon) {
    await tx
      .update(coupons)
      .set({ usedCount: coupon.usedCount + 1 })
      .where(eq(coupons.id, coupon.id));
    await tx.insert(couponRedemptions).values({ orderId: order.id, couponId: coupon.id });
  }
  for (const line of quote.lines)
    await tx
      .update(books)
      .set({ stock: sql`${books.stock} - ${line.quantity}` })
      .where(eq(books.id, line.book.id));
  await tx.insert(orderActivity).values({
    orderId: order.id,
    eventType: "PEDIDO_RECIBIDO",
    detail: actor ? "Registramos tu pedido sin costo y lo pasamos a distribución." : "Registramos tu pedido.",
    ...(actor ? { actorUserId: actor.userId, actorName: actor.name } : {}),
  });
  await tx.insert(orderEmails).values({ orderId: order.id });
  const treasuryNotices: (string | null)[] = [];
  if (actor) {
    await tx.insert(orderActivity).values({
      orderId: order.id,
      eventType: "ASIGNADO",
      detail: "Pedido sin costo asignado al gestor que lo registró.",
      actorUserId: actor.userId,
      actorName: actor.name,
    });
    for (const { imprint } of quote.accounts) {
      await createSaleIssuance(tx, order.id, imprint);
      treasuryNotices.push(await createTreasuryPaymentNotice(tx, order.id, imprint, null, buyer.email));
    }
  }
  return { orderId: order.id, trackingToken: token, created: true, treasuryNotices };
}
