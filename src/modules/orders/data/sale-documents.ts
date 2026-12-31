import { withReadDatabase, type Database } from "@/db";
import { authorizedEmails, orders, orderSaleIssuances, saleDocumentBatches, saleDocuments, user } from "@/db/schema";
import type { AuthorizedActor } from "@/modules/access/domain/policy";
import { MASTER_EMAIL } from "@/modules/access/domain/policy";
import { OperationError } from "@/modules/orders/domain/operation-error";
import type { Imprint } from "@/modules/orders/domain/types";
import { canManageSaleDocuments } from "@/modules/orders/domain/sale-documents";
import { and, asc, desc, eq, isNotNull, or, sql } from "drizzle-orm";
import "server-only";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Issuance = typeof orderSaleIssuances.$inferSelect;

// Keep the subquery qualified when Drizzle renders a single-table projection.
const activeAssignee = sql<boolean>`EXISTS (
  SELECT 1 FROM ${user} AS assignee JOIN ${authorizedEmails} AS access ON access.email = assignee.email
  WHERE assignee.id = ${sql.identifier("orders")}.${sql.identifier("assigned_to")} AND assignee.email_verified
    AND access.role = 'gestor' AND assignee.email <> ${MASTER_EMAIL}
)`;

const issuedFile = and(
  eq(saleDocuments.issuanceId, orderSaleIssuances.id),
  isNotNull(saleDocuments.uploadedAt),
  or(
    eq(saleDocuments.id, orderSaleIssuances.finalizedDocumentId),
    eq(saleDocuments.id, orderSaleIssuances.finalizedXmlDocumentId),
  ),
);

export async function createSaleIssuance(tx: Transaction, orderId: string, imprint: Issuance["publisherImprint"]) {
  await tx.insert(orderSaleIssuances).values({ orderId, publisherImprint: imprint }).onConflictDoNothing();
}

export async function lockSaleIssuance(tx: Transaction, actor: AuthorizedActor, id: string) {
  const [reference] = await tx
    .select({ orderId: orderSaleIssuances.orderId })
    .from(orderSaleIssuances)
    .where(eq(orderSaleIssuances.id, id));
  if (!reference) throw new OperationError("No se encontró la emisión.");
  // Serialize seals of a mixed order so the final confirmation creates one batch.
  const [record] = await tx
    .select({ order: orders, assigneeActive: activeAssignee })
    .from(orders)
    .where(eq(orders.id, reference.orderId))
    .for("update");
  if (!record || !canManageSaleDocuments(actor, record.order, record.assigneeActive))
    throw new OperationError("El gestor responsable del pedido registra el número del comprobante.");
  const [issuance] = await tx.select().from(orderSaleIssuances).where(eq(orderSaleIssuances.id, id)).for("update");
  if (!issuance) throw new OperationError("No se encontró la emisión.");
  const payment =
    issuance.publisherImprint === "universidad"
      ? record.order.paymentStatusUniversidad
      : record.order.paymentStatusInstituto;
  if (payment !== "VERIFICADO" || issuance.status === "ANULADA")
    throw new OperationError("El registro requiere un pago verificado o un pedido sin costo vigente.");
  return { order: record.order, issuance };
}

export async function adminSaleDocuments(orderId: string, actor: AuthorizedActor) {
  return withReadDatabase(async (db) => {
    const [[record], issuances] = await Promise.all([
      db
        .select({ assignedTo: orders.assignedTo, orderStatus: orders.orderStatus, assigneeActive: activeAssignee })
        .from(orders)
        .where(eq(orders.id, orderId)),
      db
        .select()
        .from(orderSaleIssuances)
        .where(eq(orderSaleIssuances.orderId, orderId))
        .orderBy(asc(orderSaleIssuances.publisherImprint)),
    ]);
    const canEdit = Boolean(record && canManageSaleDocuments(actor, record, record.assigneeActive));
    if (
      !issuances.some(
        (row) => row.finalizedDocumentId || row.finalizedXmlDocumentId || row.draftDocumentId || row.draftXmlDocumentId,
      )
    ) {
      return { canEdit, issuances, documents: [], confirmedIds: [] };
    }
    const [documents, batches] = await Promise.all([
      db
        .select({ document: saleDocuments })
        .from(saleDocuments)
        .innerJoin(orderSaleIssuances, eq(saleDocuments.issuanceId, orderSaleIssuances.id))
        .where(and(eq(orderSaleIssuances.orderId, orderId), isNotNull(saleDocuments.uploadedAt)))
        .orderBy(desc(saleDocuments.createdAt)),
      db
        .select({ ids: saleDocumentBatches.documentIds })
        .from(saleDocumentBatches)
        .where(eq(saleDocumentBatches.orderId, orderId)),
    ]);
    return {
      canEdit,
      issuances,
      documents: documents.map(({ document }) => document),
      confirmedIds: batches.flatMap(({ ids }) => ids),
    };
  });
}

export async function customerSaleIssuances(orderId: string) {
  const rows = await withReadDatabase((db) =>
    db
      .select({
        imprint: orderSaleIssuances.publisherImprint,
        number: orderSaleIssuances.documentNumber,
        file: { id: saleDocuments.id, name: saleDocuments.fileName, mimeType: saleDocuments.mimeType },
      })
      .from(orderSaleIssuances)
      .leftJoin(saleDocuments, issuedFile)
      .where(eq(orderSaleIssuances.orderId, orderId))
      .orderBy(asc(orderSaleIssuances.publisherImprint), asc(saleDocuments.mimeType)),
  );
  const numbers = new Map<Imprint, string>();
  const files = rows.flatMap(({ imprint, number, file }) => {
    if (number) numbers.set(imprint, number);
    return file ? [{ ...file, imprint }] : [];
  });
  return { numbers: [...numbers].map(([imprint, number]) => ({ imprint, number })), files };
}

export async function customerSaleDocumentFile(token: string, documentId: string) {
  const [file] = await withReadDatabase((db) =>
    db
      .select({
        driveId: saleDocuments.driveFileId,
        hash: saleDocuments.contentHash,
        fileName: saleDocuments.fileName,
        mimeType: saleDocuments.mimeType,
      })
      .from(orders)
      .innerJoin(orderSaleIssuances, eq(orderSaleIssuances.orderId, orders.id))
      .innerJoin(saleDocuments, issuedFile)
      .where(and(eq(orders.trackingToken, token), eq(saleDocuments.id, documentId))),
  );
  return file;
}
