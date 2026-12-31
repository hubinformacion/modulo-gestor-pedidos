import { canAttendOrders, type AuthorizedActor } from "@/modules/access/domain/policy";
import { OperationError } from "@/modules/orders/domain/operation-error";
import { z } from "zod";

export const saleMimeTypes = { pdf: "application/pdf", xml: "application/xml" } as const;
export const maxSaleFileBytes = 3 * 1024 * 1024;

export const saleDocumentNumberSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9/-]{0,39}$/, "Ingresa la serie y número del comprobante, hasta 40 caracteres.")
  .regex(/[0-9]/, "El número debe contener al menos un dígito.");
export const registerSaleNumberSchema = z.strictObject({
  id: z.uuid(),
  version: z.iso.datetime(),
  number: saleDocumentNumberSchema,
  reason: z.string().trim().max(500, "El motivo debe tener hasta 500 caracteres.").optional(),
});

export const saleIssuanceLabels = {
  PENDIENTE: "Pendiente",
  FINALIZADA: "Registrado",
  DEVUELTA: "En corrección",
  ANULADA: "Pedido cancelado",
} as const;
export class StaleDocumentBatch extends OperationError {}

export function canManageSaleDocuments(
  actor: AuthorizedActor,
  order: { assignedTo: string | null; orderStatus: string },
  assigneeActive: boolean,
) {
  return (
    canAttendOrders(actor) &&
    order.orderStatus !== "CANCELADO" &&
    (order.assignedTo === actor.userId || (order.orderStatus === "ENTREGADO" && !assigneeActive))
  );
}
