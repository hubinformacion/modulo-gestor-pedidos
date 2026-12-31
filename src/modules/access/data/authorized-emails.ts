import type { Database } from "@/db";
import { authorizedEmails, orderActivity, orders, session, treasuryMailboxes, user } from "@/db/schema";
import { writeManagementAudit } from "@/modules/access/data/management-audit";
import {
  AccessError,
  authorizedEmailSchema,
  isMasterEmail,
  MASTER_EMAIL,
  type AccessActionResult,
  type AuthorizedActor,
} from "@/modules/access/domain/policy";
import { and, eq, gt, inArray, notInArray } from "drizzle-orm";
import "server-only";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export async function assertCurrentMaster(tx: Transaction, actor: AuthorizedActor) {
  if (!isMasterEmail(actor.email)) throw new AccessError("FORBIDDEN");
  const [allowed] = await tx
    .select()
    .from(authorizedEmails)
    .where(eq(authorizedEmails.email, MASTER_EMAIL))
    .for("update");
  if (!allowed || allowed.role !== "gestor") throw new AccessError("FORBIDDEN");
  const [validSession] = await tx
    .select({ id: session.id })
    .from(session)
    .innerJoin(user, eq(user.id, session.userId))
    .where(
      and(
        eq(session.id, actor.sessionId),
        eq(session.userId, actor.userId),
        gt(session.expiresAt, new Date()),
        eq(user.email, MASTER_EMAIL),
        eq(user.emailVerified, true),
      ),
    );
  if (!validSession) throw new AccessError("UNAUTHENTICATED");
}

export async function addAuthorizedEmail(
  db: Database,
  actor: AuthorizedActor,
  input: unknown,
): Promise<AccessActionResult> {
  if (!isMasterEmail(actor.email)) throw new AccessError("FORBIDDEN");
  const email = authorizedEmailSchema.safeParse(input);
  if (!email.success) return { success: false, message: "Ingresa un correo válido." };
  return db.transaction(async (tx) => {
    await assertCurrentMaster(tx, actor);
    const [mailbox] = await tx
      .select({ email: treasuryMailboxes.email })
      .from(treasuryMailboxes)
      .where(eq(treasuryMailboxes.email, email.data))
      .limit(1);
    if (mailbox) return { success: false, message: "Este correo está configurado como destinatario de Tesorería." };
    const inserted = await tx
      .insert(authorizedEmails)
      .values({ email: email.data, addedBy: actor.email })
      .onConflictDoNothing()
      .returning({ email: authorizedEmails.email });
    if (inserted.length)
      await writeManagementAudit(tx, actor, "ACCESS_CREATED", "access", email.data, {
        previous: null,
        next: { role: "gestor" },
      });
    return inserted.length
      ? { success: true, message: "Correo autorizado correctamente." }
      : { success: false, message: "Este correo ya está autorizado." };
  });
}

export async function removeAuthorizedEmail(
  db: Database,
  actor: AuthorizedActor,
  input: unknown,
): Promise<AccessActionResult> {
  if (!isMasterEmail(actor.email)) throw new AccessError("FORBIDDEN");
  const email = authorizedEmailSchema.safeParse(input);
  if (!email.success) return { success: false, message: "Ingresa un correo válido." };
  if (email.data === MASTER_EMAIL) {
    return { success: false, message: "El correo maestro no se puede eliminar." };
  }
  return db.transaction(async (tx) => {
    await assertCurrentMaster(tx, actor);
    const deleted = await tx
      .delete(authorizedEmails)
      .where(and(eq(authorizedEmails.email, email.data), eq(authorizedEmails.role, "gestor")))
      .returning();
    if (!deleted.length) return { success: false, message: "El correo ya no está autorizado." };
    await writeManagementAudit(tx, actor, "ACCESS_REVOKED", "access", email.data, {
      previous: { role: deleted[0].role },
      next: null,
    });
    const owners = await tx.select({ id: user.id }).from(user).where(eq(user.email, email.data));
    if (owners.length) {
      const released = await tx
        .update(orders)
        .set({ assignedTo: null, assignedName: null, assignedAt: null })
        .where(
          and(
            inArray(
              orders.assignedTo,
              owners.map((owner) => owner.id),
            ),
            notInArray(orders.orderStatus, ["ENTREGADO", "CANCELADO"]),
          ),
        )
        .returning({ id: orders.id });
      if (released.length)
        await tx.insert(orderActivity).values(
          released.map((order) => ({
            orderId: order.id,
            actorUserId: actor.userId,
            actorName: actor.name,
            eventType: "LIBERADO",
            detail: "El pedido está disponible para un gestor del equipo.",
          })),
        );
      await tx.delete(session).where(
        inArray(
          session.userId,
          owners.map((owner) => owner.id),
        ),
      );
    }
    return { success: true, message: "Acceso revocado y sesiones cerradas." };
  });
}
