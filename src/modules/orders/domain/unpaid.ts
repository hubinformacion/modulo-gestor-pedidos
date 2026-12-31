export const unpaidAfterDays = 7;
const unpaidStatuses = ["NO_APLICA", "PENDIENTE", "RECHAZADO"];

export function unpaidCutoff(now = new Date()) {
  return new Date(now.getTime() - unpaidAfterDays * 86_400_000);
}

// Orders that still hold stock without any payment under review or verified. A
// recent rejection restarts the wait so the buyer can upload another receipt.
export function isUnpaidOverdue(
  order: {
    orderStatus: string;
    paymentStatusUniversidad: string;
    paymentStatusInstituto: string;
    createdAt: Date;
    updatedAt: Date;
  },
  now = new Date(),
) {
  const payments = [order.paymentStatusUniversidad, order.paymentStatusInstituto];
  const cutoff = unpaidCutoff(now);
  return (
    order.orderStatus === "PENDIENTE_PAGO" &&
    payments.every((status) => unpaidStatuses.includes(status)) &&
    order.createdAt <= cutoff &&
    (!payments.includes("RECHAZADO") || order.updatedAt <= cutoff)
  );
}
