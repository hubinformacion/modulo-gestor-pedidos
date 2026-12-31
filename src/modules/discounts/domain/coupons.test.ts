import assert from "node:assert/strict";
import { it } from "node:test";
import { assertCoupon } from "./coupons";

const at = new Date("2027-01-15T12:00:00Z");
const coupon = {
  status: "ACTIVO" as const,
  audience: "all" as const,
  startsAt: null,
  endsAt: null,
  maxUses: null,
  usedCount: 0,
};

it("acepta un cupón vigente con usos disponibles", () => {
  assert.doesNotThrow(() => assertCoupon(coupon, "publico_general", at));
  assert.doesNotThrow(() => assertCoupon({ ...coupon, startsAt: at, maxUses: 2, usedCount: 1 }, "publico_general", at));
});
it("rechaza cupones inexistentes, inactivos, ajenos, fuera de vigencia o agotados", () => {
  const later = new Date(at.getTime() + 1);
  for (const invalid of [
    undefined,
    { ...coupon, status: "INACTIVO" as const },
    { ...coupon, audience: "comunidad_continental" as const },
    { ...coupon, startsAt: later },
    { ...coupon, endsAt: at },
    { ...coupon, maxUses: 1, usedCount: 1 },
  ])
    assert.throws(() => assertCoupon(invalid, "publico_general", at), /cupón/);
});
