import { withDatabase } from "@/db";
import { orderEmails, orderNotifications, orders } from "@/db/schema";
import { readSentMailHeaders } from "@/integrations/google/gmail";
import {
  NoMailRecipients,
  sendOrderConfirmationEmail,
  sendOrderUpdateEmail,
} from "@/modules/orders/application/email-sender";
import { reportServerError, safeErrorDetails } from "@/shared/logging/server-diagnostics";
import { getTrackedOrder } from "@/modules/orders/data/tracking";
import { readSaleBatch, saleDocumentBytes } from "@/modules/orders/application/sale-documents";
import { StaleDocumentBatch } from "@/modules/orders/domain/sale-documents";
import { and, desc, eq, isNotNull, isNull, ne } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import "server-only";
import { getMailProvider } from "@/shared/config/mail";

// Verify Gmail's actual headers, not the Message-ID we hoped it would preserve.
// This helper only reads metadata; it never sends a message.
export async function synchronizeOrderThread(token: string): Promise<boolean> {
  const tracking = await getTrackedOrder(token);
  if (!tracking || !tracking.emailMessageId) return false;
  try {
    if (!tracking.emailHeadersVerified) {
      const headers = await readSentMailHeaders(tracking.emailMessageId);
      await withDatabase((db) =>
        db
          .update(orderEmails)
          .set({
            gmailThreadId: headers.threadId,
            rfcMessageId: headers.rfcMessageId,
            subjectHeader: headers.subjectHeader,
            headersVerified: true,
            lastRfcMessageId: headers.rfcMessageId,
            rfcReferences: [headers.rfcMessageId],
            threadIssue: null,
          })
          .where(and(eq(orderEmails.orderId, tracking.order.id), eq(orderEmails.headersVerified, false))),
      );
    }
    const [latest] = await withDatabase((db) =>
      db
        .select()
        .from(orderNotifications)
        .where(
          and(
            eq(orderNotifications.orderId, tracking.order.id),
            eq(orderNotifications.status, "ENVIADO"),
            ne(orderNotifications.eventType, "COMPROBANTE_RECIBIDO"),
            isNotNull(orderNotifications.gmailMessageId),
          ),
        )
        .orderBy(desc(orderNotifications.createdAt), desc(orderNotifications.id))
        .limit(1),
    );
    if (latest?.gmailMessageId && !latest.rfcMessageId) {
      const headers = await readSentMailHeaders(latest.gmailMessageId);
      const current = await getTrackedOrder(token);
      if (headers.threadId === current?.emailThreadId) {
        await withDatabase((db) =>
          db.transaction(async (tx) => {
            await tx
              .update(orderNotifications)
              .set({ rfcMessageId: headers.rfcMessageId })
              .where(eq(orderNotifications.id, latest.id));
            await tx
              .update(orderEmails)
              .set({
                lastRfcMessageId: headers.rfcMessageId,
                rfcReferences: [...new Set([...(current?.emailReferences ?? []), headers.rfcMessageId])].slice(-10),
                threadIssue: null,
              })
              .where(eq(orderEmails.orderId, tracking.order.id));
          }),
        );
      } else
        await withDatabase((db) =>
          db
            .update(orderNotifications)
            .set({ rfcMessageId: headers.rfcMessageId })
            .where(eq(orderNotifications.id, latest.id)),
        );
      // Older updates that already went to another thread are never resent.
    }
    return true;
  } catch (error) {
    const issue =
      safeErrorDetails(error).status === 403 ? "GMAIL_METADATA_PERMISSION_REQUIRED" : "GMAIL_HEADERS_UNAVAILABLE";
    await withDatabase((db) =>
      db
        .update(orderEmails)
        .set({ threadIssue: issue, lastAttemptAt: new Date() })
        .where(eq(orderEmails.orderId, tracking.order.id)),
    );
    reportServerError("order.mail.headers", error);
    return false;
  }
}

// Only the ID created by the current mutation is accepted. No queue scans,
// handoffs, page recovery or retries of previous events.
export async function deliverOrderEmail(token: string, notificationId: string | null): Promise<boolean> {
  const leaseId = randomUUID();
  let orderId: string | undefined;
  let accepted = false;
  try {
    const tracking = await getTrackedOrder(token);
    if (!tracking) return false;
    orderId = tracking.order.id;
    const claim = await withDatabase((db) =>
      db.transaction(async (tx) => {
        const [order] = await tx.select().from(orders).where(eq(orders.id, orderId!)).for("update");
        const [mail] = await tx.select().from(orderEmails).where(eq(orderEmails.orderId, order.id)).for("update");
        if (!mail) return null;
        const [event] = notificationId
          ? await tx
              .select()
              .from(orderNotifications)
              .where(and(eq(orderNotifications.id, notificationId), eq(orderNotifications.orderId, order.id)))
              .for("update")
          : [];
        if (
          notificationId &&
          (!event || event.status !== "NO_ENVIADO" || event.attempts !== 0 || event.eventType === "ASIGNADO")
        )
          return null;
        if (!notificationId && (mail.status !== "NO_ENVIADO" || mail.attempts !== 0)) return null;
        const busy = mail.leaseUntil && mail.leaseUntil > new Date();
        const obsolete = order.orderStatus === "CANCELADO" && (!event || event.eventType !== "CANCELADO");
        const state = {
          status: obsolete ? "OMITIDO" : busy ? "ERROR" : "ENVIANDO",
          attempts: 1,
          lastAttemptAt: new Date(),
        };
        if (event) await tx.update(orderNotifications).set(state).where(eq(orderNotifications.id, event.id));
        else
          await tx
            .update(orderEmails)
            .set({ ...state, status: obsolete ? "NO_ENVIADO" : state.status })
            .where(eq(orderEmails.orderId, order.id));
        if (busy || obsolete) return null;
        await tx
          .update(orderEmails)
          .set({ leaseId, leaseUntil: new Date(Date.now() + 300_000) })
          .where(eq(orderEmails.orderId, order.id));
        return { event };
      }),
    );
    if (!claim) return false;
    if (
      getMailProvider() === "gmail" &&
      claim.event &&
      claim.event.eventType !== "COMPROBANTE_RECIBIDO" &&
      tracking.emailMessageId
    )
      await synchronizeOrderThread(token); // On failure the sender starts a new conversation.
    const current = await getTrackedOrder(token);
    if (!current) throw new Error("ORDER_UNAVAILABLE");
    const event = claim.event;
    const attachments =
      event?.eventType === "DOCUMENTOS_VENTA" && event.payload.batchId
        ? await Promise.all(
            (await readSaleBatch(current.order.id, event.payload.batchId)).map(async ({ document }) => ({
              filename: document.fileName,
              mimeType: document.mimeType,
              content: await saleDocumentBytes(document.driveFileId, document.contentHash, document.mimeType),
            })),
          )
        : undefined;
    const sent = event
      ? await sendOrderUpdateEmail(current, event, attachments)
      : await sendOrderConfirmationEmail(current);
    accepted = true; // Never submit again after the selected provider accepted the message.
    await withDatabase((db) =>
      db.transaction(async (tx) => {
        const audit = { status: "ENVIADO", provider: sent.provider, providerMessageId: sent.providerMessageId };
        if (event)
          await tx
            .update(orderNotifications)
            .set({ ...audit, gmailMessageId: sent.id })
            .where(eq(orderNotifications.id, event.id));
        // The first message never reached Gmail: later replies follow this one.
        if (event && sent.provider === "gmail" && event.eventType !== "COMPROBANTE_RECIBIDO")
          await tx
            .update(orderEmails)
            .set({ gmailMessageId: sent.id, gmailThreadId: sent.threadId, headersVerified: false })
            .where(and(eq(orderEmails.orderId, current.order.id), isNull(orderEmails.gmailMessageId)));
        if (!event)
          await tx
            .update(orderEmails)
            .set({
              ...audit,
              sentAt: new Date(),
              ...(sent.provider === "gmail"
                ? { gmailMessageId: sent.id, gmailThreadId: sent.threadId, headersVerified: false }
                : {}),
            })
            .where(eq(orderEmails.orderId, current.order.id));
      }),
    );
    if (sent.provider === "gmail" && event?.eventType !== "COMPROBANTE_RECIBIDO") await synchronizeOrderThread(token);
    return true;
  } catch (error) {
    if (orderId && !accepted) {
      try {
        await withDatabase(async (db) => {
          if (notificationId)
            await db
              .update(orderNotifications)
              .set({
                status: error instanceof StaleDocumentBatch || error instanceof NoMailRecipients ? "OMITIDO" : "ERROR",
              })
              .where(
                and(
                  eq(orderNotifications.id, notificationId),
                  eq(orderNotifications.orderId, orderId!),
                  eq(orderNotifications.status, "ENVIANDO"),
                ),
              );
          else
            await db
              .update(orderEmails)
              .set({ status: "ERROR" })
              .where(and(eq(orderEmails.orderId, orderId!), eq(orderEmails.status, "ENVIANDO")));
        });
      } catch (persistError) {
        reportServerError("order.mail.audit", persistError);
      }
    }
    reportServerError("order.mail.immediate", error);
    return accepted;
  } finally {
    if (orderId) {
      try {
        await withDatabase((db) =>
          db
            .update(orderEmails)
            .set({ leaseId: null, leaseUntil: null })
            .where(and(eq(orderEmails.orderId, orderId!), eq(orderEmails.leaseId, leaseId))),
        );
      } catch (error) {
        reportServerError("order.mail.release", error);
      }
    }
  }
}
