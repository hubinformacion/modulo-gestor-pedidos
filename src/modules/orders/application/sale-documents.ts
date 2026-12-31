import { withDatabase, withReadDatabase } from "@/db";
import {
  orderActivity,
  orderEmails,
  orderNotifications,
  orderSaleIssuances,
  saleDocumentBatches,
  saleDocuments,
} from "@/db/schema";
import { readSmallDriveFile } from "@/integrations/google/drive";
import { assertOrderOperator } from "@/modules/access/data/transaction-access";
import type { AuthorizedActor } from "@/modules/access/domain/policy";
import { lockSaleIssuance } from "@/modules/orders/data/sale-documents";
import { OperationError, checkVersion } from "@/modules/orders/domain/operation-error";
import { receiptMimeType } from "@/modules/orders/domain/receipt";
import {
  StaleDocumentBatch,
  maxSaleFileBytes,
  saleMimeTypes,
  type registerSaleNumberSchema,
} from "@/modules/orders/domain/sale-documents";
import { imprintNames, type Imprint } from "@/modules/orders/domain/types";
import { isWellFormedXml } from "@/shared/utils/xml";
import { and, asc, eq, gt, inArray } from "drizzle-orm";
import { createHash } from "node:crypto";
import type { z } from "zod";
import "server-only";

type Issuance = typeof orderSaleIssuances.$inferSelect;

export async function registerSaleNumber(actor: AuthorizedActor, input: z.infer<typeof registerSaleNumberSchema>) {
  return withDatabase((db) =>
    db.transaction(async (tx) => {
      await assertOrderOperator(tx, actor);
      const { order, issuance } = await lockSaleIssuance(tx, actor, input.id);
      const result = { orderId: order.id, token: order.trackingToken, notificationId: null as string | null };
      const previous = issuance.documentNumber;
      if (issuance.status === "FINALIZADA" && previous === input.number) return result;
      checkVersion(issuance.updatedAt, input.version);
      if (previous && (!input.reason || input.reason.length < 5))
        throw new OperationError("Indica por qué cambias el número (mínimo 5 caracteres).");

      const now = new Date();
      const [sending] = await tx
        .select({ id: orderNotifications.id })
        .from(orderNotifications)
        .innerJoin(orderEmails, eq(orderEmails.orderId, orderNotifications.orderId))
        .where(
          and(
            eq(orderNotifications.orderId, order.id),
            eq(orderNotifications.eventType, "DOCUMENTOS_VENTA"),
            eq(orderNotifications.status, "ENVIANDO"),
            gt(orderEmails.leaseUntil, now),
          ),
        )
        .limit(1);
      if (sending)
        throw new OperationError(
          "El aviso al comprador se está enviando. Espera un momento antes de cambiar el número.",
        );

      await tx
        .update(orderSaleIssuances)
        .set({
          status: "FINALIZADA",
          documentNumber: input.number,
          finalizedBy: actor.email,
          finalizedAt: now,
          updatedAt: new Date(Math.max(now.getTime(), issuance.updatedAt.getTime() + 1)),
          ...(previous ? { cycle: issuance.cycle + 1, returnReason: input.reason } : {}),
        })
        .where(eq(orderSaleIssuances.id, issuance.id));
      const imprint = imprintNames[issuance.publisherImprint];
      await tx.insert(orderActivity).values({
        orderId: order.id,
        actorUserId: actor.userId,
        actorName: actor.name,
        eventType: previous ? "DOCUMENTOS_EN_CORRECCION" : "DOCUMENTOS_CONFIRMADOS",
        detail: previous
          ? `Corrigió el número de comprobante de ${imprint} de ${previous} a ${input.number}. Motivo: ${input.reason}`
          : `Registró el número de comprobante ${input.number} de ${imprint}.`,
      });

      const issuances = await tx.select().from(orderSaleIssuances).where(eq(orderSaleIssuances.orderId, order.id));
      const requiredImprints: Imprint[] =
        order.orderType === "mixto"
          ? ["universidad", "instituto"]
          : [order.orderType === "solo_universidad" ? "universidad" : "instituto"];
      const required = requiredImprints.map((seal) => issuances.find((row) => row.publisherImprint === seal));
      if (!required.every((row) => row?.status === "FINALIZADA" && row.documentNumber)) return result;

      // Supersede an older notice whose originating request did not yet claim delivery.
      await tx
        .update(orderNotifications)
        .set({ status: "OMITIDO" })
        .where(
          and(
            eq(orderNotifications.orderId, order.id),
            eq(orderNotifications.eventType, "DOCUMENTOS_VENTA"),
            eq(orderNotifications.status, "NO_ENVIADO"),
          ),
        );
      const payload: Record<string, string> = { correction: String(required.some((row) => row && row.cycle > 1)) };
      for (const row of required) {
        if (row?.documentNumber)
          payload[row.publisherImprint === "universidad" ? "numberUniversidad" : "numberInstituto"] =
            row.documentNumber;
      }
      const [event] = await tx
        .insert(orderNotifications)
        .values({ orderId: order.id, eventType: "DOCUMENTOS_VENTA", payload })
        .returning({ id: orderNotifications.id });
      return { ...result, notificationId: event.id };
    }),
  );
}

function validSaleBytes(bytes: Buffer, mimeType: typeof saleDocuments.$inferSelect.mimeType) {
  return mimeType === saleMimeTypes.pdf ? receiptMimeType(bytes) === mimeType : isWellFormedXml(bytes);
}

function issuedSaleIds(issuance: Pick<Issuance, "finalizedDocumentId" | "finalizedXmlDocumentId">) {
  return [issuance.finalizedDocumentId, issuance.finalizedXmlDocumentId].filter((id): id is string => id !== null);
}

export async function readSaleBatch(orderId: string, batchId: string) {
  return withReadDatabase(async (db) => {
    const [batch] = await db
      .select()
      .from(saleDocumentBatches)
      .where(and(eq(saleDocumentBatches.id, batchId), eq(saleDocumentBatches.orderId, orderId)));
    if (!batch) throw new StaleDocumentBatch();
    const issuances = await db.select().from(orderSaleIssuances).where(eq(orderSaleIssuances.orderId, orderId));
    const issuedIds = issuances.flatMap(issuedSaleIds);
    if (
      !issuances.every((row) => row.status === "FINALIZADA" && !row.documentNumber && row.finalizedDocumentId) ||
      issuedIds.length !== batch.documentIds.length ||
      !issuedIds.every((id) => batch.documentIds.includes(id))
    )
      throw new StaleDocumentBatch();
    const documents = await db
      .select({ document: saleDocuments, imprint: orderSaleIssuances.publisherImprint })
      .from(saleDocuments)
      .innerJoin(orderSaleIssuances, eq(orderSaleIssuances.id, saleDocuments.issuanceId))
      .where(and(eq(orderSaleIssuances.orderId, orderId), inArray(saleDocuments.id, batch.documentIds)))
      .orderBy(asc(orderSaleIssuances.publisherImprint), asc(saleDocuments.mimeType));
    if (documents.length !== batch.documentIds.length || documents.some((row) => !row.document.uploadedAt))
      throw new StaleDocumentBatch();
    return documents;
  });
}

export async function saleDocumentBytes(
  fileId: string,
  expectedHash: string,
  mimeType: typeof saleDocuments.$inferSelect.mimeType,
) {
  const bytes = await readSmallDriveFile(fileId, maxSaleFileBytes);
  if (createHash("sha256").update(bytes).digest("hex") !== expectedHash || !validSaleBytes(bytes, mimeType))
    throw new OperationError("El documento almacenado no coincide con el archivo confirmado.");
  return bytes;
}
