import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { latestMailFailed, type BuyerMail } from "./buyer-mail";
import { annulPurchaseSchema, canBuyerCancel } from "./cancellation-validation";
import { canReplyInThread } from "./mail-thread";
import { isUnpaidOverdue } from "./unpaid";

const pending = {
  orderStatus: "PENDIENTE_PAGO",
  paymentStatusUniversidad: "PENDIENTE",
  paymentStatusInstituto: "NO_APLICA",
};

describe("cancelación", () => {
  it("permite al comprador cancelar antes de verificar un pago", () => {
    assert.equal(canBuyerCancel(pending), true);
    assert.equal(canBuyerCancel({ ...pending, paymentStatusUniversidad: "EN_REVISION" }), true);
  });
  it("la impide con un sello verificado o fuera de pendiente de pago", () => {
    assert.equal(canBuyerCancel({ ...pending, paymentStatusInstituto: "VERIFICADO" }), false);
    for (const orderStatus of ["EN_PREPARACION", "DESPACHADO", "ENTREGADO", "CANCELADO"])
      assert.equal(canBuyerCancel({ ...pending, orderStatus }), false);
  });
  it("exige un motivo al gestor", () => {
    const input = { id: crypto.randomUUID(), version: new Date().toISOString() };
    assert.equal(annulPurchaseSchema.safeParse({ ...input, reason: "  no " }).success, false);
    assert.equal(annulPurchaseSchema.safeParse({ ...input, reason: "Falta de pago" }).success, true);
  });
});

describe("pedidos sin pago", () => {
  const now = new Date("2027-01-20T12:00:00Z");
  const old = { ...pending, createdAt: new Date("2027-01-10T12:00:00Z"), updatedAt: new Date("2027-01-10T12:00:00Z") };
  it("señala los pendientes desde hace siete días o más", () => {
    assert.equal(isUnpaidOverdue(old, now), true);
    assert.equal(isUnpaidOverdue({ ...old, createdAt: new Date("2027-01-13T12:00:00Z") }, now), true);
    assert.equal(isUnpaidOverdue({ ...old, createdAt: new Date("2027-01-13T12:00:01Z") }, now), false);
  });
  it("omite pagos en revisión, verificados y pedidos fuera de pendiente", () => {
    assert.equal(isUnpaidOverdue({ ...old, paymentStatusUniversidad: "EN_REVISION" }, now), false);
    assert.equal(isUnpaidOverdue({ ...old, paymentStatusInstituto: "VERIFICADO" }, now), false);
    assert.equal(isUnpaidOverdue({ ...old, orderStatus: "CANCELADO" }, now), false);
  });
  it("da un plazo nuevo después de un rechazo reciente", () => {
    const rejected = { ...old, paymentStatusUniversidad: "RECHAZADO" };
    assert.equal(isUnpaidOverdue({ ...rejected, updatedAt: new Date("2027-01-19T12:00:00Z") }, now), false);
    assert.equal(isUnpaidOverdue(rejected, now), true);
  });
});

describe("correos al comprador", () => {
  const thread = {
    emailHeadersVerified: true,
    emailThreadId: "t",
    emailRfcMessageId: "<m@x>",
    emailSubjectHeader: "Pedido",
  };
  it("responde en el hilo solo con todos sus datos verificados", () => {
    assert.equal(canReplyInThread(thread), true);
    assert.equal(canReplyInThread({ ...thread, emailHeadersVerified: false }), false);
    for (const key of ["emailThreadId", "emailRfcMessageId", "emailSubjectHeader"])
      assert.equal(canReplyInThread({ ...thread, [key]: null }), false);
  });
  it("alerta solo si falló el aviso más reciente", () => {
    const mail = (status: string): BuyerMail => ({ id: status, event: "DESPACHADO", status, createdAt: new Date() });
    assert.equal(latestMailFailed([mail("ERROR"), mail("ENVIADO")]), true);
    assert.equal(latestMailFailed([mail("ENVIADO"), mail("ERROR")]), false);
    assert.equal(latestMailFailed([mail("OMITIDO"), mail("ERROR")]), true);
    assert.equal(latestMailFailed([]), false);
  });
});
