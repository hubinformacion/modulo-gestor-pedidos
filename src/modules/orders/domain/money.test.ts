import assert from "node:assert/strict";
import { it } from "node:test";
import { centsToDecimal, toCents } from "./money";

it("convierte importes sin perder céntimos", () => {
  for (const [text, cents] of [
    ["0", 0],
    ["0.1", 10],
    ["19.99", 1999],
    ["1234567890.05", 123456789005],
  ] as const)
    assert.equal(toCents(text), cents);
  for (const text of ["0.00", "0.07", "19.99", "1500.50"]) assert.equal(centsToDecimal(toCents(text)), text);
});
it("rechaza importes no válidos", () => {
  for (const text of ["", "-1", "1.999", "1,50", "abc"]) assert.throws(() => toCents(text));
  for (const cents of [-1, 1.5, Number.NaN]) assert.throws(() => centsToDecimal(cents));
});
