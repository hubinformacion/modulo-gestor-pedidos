const events: Record<string, string> = {
  PEDIDO_RECIBIDO: "Registro del pedido",
  PAGO_VERIFICADO: "Pago verificado",
  PAGO_RECHAZADO: "Comprobante rechazado",
  DESPACHADO: "Despacho o recojo disponible",
  ENTREGADO: "Entrega confirmada",
  DOCUMENTOS_VENTA: "Boleta o factura",
  CANCELADO: "Cancelación del pedido",
};
const statuses: Record<string, string> = {
  ENVIADO: "Enviado",
  ERROR: "No se pudo enviar",
  OMITIDO: "Omitido",
  ENVIANDO: "Sin confirmar",
  NO_ENVIADO: "No enviado",
};

export type BuyerMail = { id: string; event: string; status: string; createdAt: Date };

export const buyerMailEvent = (mail: BuyerMail) => events[mail.event] ?? "Aviso del pedido";
export const buyerMailStatus = (mail: BuyerMail) => statuses[mail.status] ?? "Sin confirmar";

// Newest first. Only the latest notice matters: a later delivery supersedes an earlier failure.
export function latestMailFailed(mails: BuyerMail[]) {
  return mails.find((mail) => mail.status !== "OMITIDO")?.status === "ERROR";
}
