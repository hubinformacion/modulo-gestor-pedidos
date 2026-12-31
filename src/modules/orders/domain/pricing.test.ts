import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertPayablePublicQuote, bookPrice, calculateQuote, quoteStamp } from "./pricing";
import type { CatalogBook, CouponOffer, PromotionOffer } from "./types";

const at = Date.parse("2027-01-15T12:00:00Z");
const rates = { lima_callao: 1500, provincia: 2500 };
const pickup = { type: "recojo_campus", district: "" } as const;
const lima = { type: "delivery", district: "150101" } as const;
const province = { type: "delivery", district: "120101" } as const;

function book(id: string, extra: Partial<CatalogBook> = {}): CatalogBook {
  return {
    id,
    inventoryCode: id,
    title: id,
    author: "",
    publisherImprint: "universidad",
    standardPrice: "50.00",
    communityPrice: "40.00",
    stock: 10,
    ...extra,
  };
}
function promotion(id: string, percent: number, extra: Partial<PromotionOffer> = {}): PromotionOffer {
  return {
    id,
    name: id,
    communityPercent: percent,
    publicPercent: percent,
    startsAt: "2027-01-01T00:00:00Z",
    endsAt: "2027-02-01T00:00:00Z",
    ...extra,
  };
}
const coupon = (percent: number, bookIds?: string[]): CouponOffer => ({
  code: "CUPON",
  percent,
  scope: bookIds ? "selected" : "all",
  bookIds: bookIds ?? [],
});

describe("precio por publicación", () => {
  it("aplica la tarifa según el tipo de comprador", () => {
    assert.equal(bookPrice(book("a"), "publico_general", at).unitPrice, 5000);
    assert.equal(bookPrice(book("a"), "comunidad_continental", at).unitPrice, 4000);
  });
  it("usa la promoción mayor sin sumar porcentajes", () => {
    const price = bookPrice(
      book("a", { promotions: [promotion("p10", 10), promotion("p30", 30)] }),
      "publico_general",
      at,
    );
    assert.equal(price.unitPrice, 3500);
    assert.equal(price.promotionId, "p30");
  });
  it("incluye el inicio de la vigencia y excluye el fin", () => {
    const item = book("a", { promotions: [promotion("p", 10)] });
    assert.equal(bookPrice(item, "publico_general", Date.parse("2027-01-01T00:00:00Z")).unitPrice, 4500);
    assert.equal(bookPrice(item, "publico_general", Date.parse("2027-02-01T00:00:00Z")).unitPrice, 5000);
  });
  it("excluye al público con descuento 0", () => {
    const item = book("a", { promotions: [promotion("p", 20, { publicPercent: 0 })] });
    assert.equal(bookPrice(item, "publico_general", at).unitPrice, 5000);
    assert.equal(bookPrice(item, "comunidad_continental", at).unitPrice, 3200);
  });
  it("conserva al menos un céntimo", () => {
    const item = book("a", { standardPrice: "0.01", promotions: [promotion("p", 99)] });
    assert.equal(bookPrice(item, "publico_general", at).unitPrice, 1);
  });
});

describe("cotización", () => {
  it("cobra el flete de un pedido mixto solo en Universidad", () => {
    const quote = calculateQuote(
      [book("u"), book("i", { publisherImprint: "instituto" })],
      [
        { bookId: "u", quantity: 1 },
        { bookId: "i", quantity: 2 },
      ],
      "publico_general",
      lima,
      at,
      rates,
    );
    assert.equal(quote.orderType, "mixto");
    assert.deepEqual(
      quote.accounts.map(({ imprint, shipping, total }) => [imprint, shipping, total]),
      [
        ["universidad", 1500, 6500],
        ["instituto", 0, 10000],
      ],
    );
    assert.equal(quote.total, 16500);
  });
  it("cobra el flete en Instituto si es el único sello", () => {
    const quote = calculateQuote(
      [book("i", { publisherImprint: "instituto" })],
      [{ bookId: "i", quantity: 1 }],
      "publico_general",
      province,
      at,
      rates,
    );
    assert.equal(quote.accounts[0].shipping, 2500);
  });
  it("no trata una zona sin tarifa como envío gratuito", () => {
    const quote = calculateQuote([book("u")], [{ bookId: "u", quantity: 1 }], "publico_general", lima, at, {
      provincia: 2500,
    });
    assert.equal(quote.shippingUnavailable, true);
    assert.equal(quote.shippingKnown, false);
  });
  it("aplica el cupón cuando ahorra más y no lo suma a la promoción", () => {
    const quote = calculateQuote(
      [book("u", { promotions: [promotion("p", 10)] })],
      [{ bookId: "u", quantity: 2 }],
      "publico_general",
      pickup,
      at,
      rates,
      coupon(20),
    );
    assert.equal(quote.total, 8000);
    assert.equal(quote.couponApplied?.code, "CUPON");
    assert.equal(quote.lines[0].promotionId, null);
  });
  it("conserva la promoción en caso de empate", () => {
    const quote = calculateQuote(
      [book("u", { promotions: [promotion("p", 20)] })],
      [{ bookId: "u", quantity: 1 }],
      "publico_general",
      pickup,
      at,
      rates,
      coupon(20),
    );
    assert.equal(quote.couponApplied, null);
    assert.equal(quote.lines[0].promotionId, "p");
  });
  it("limita el cupón a los títulos seleccionados", () => {
    const quote = calculateQuote(
      [book("a"), book("b")],
      [
        { bookId: "a", quantity: 1 },
        { bookId: "b", quantity: 1 },
      ],
      "publico_general",
      pickup,
      at,
      rates,
      coupon(50, ["a"]),
    );
    assert.deepEqual(
      quote.lines.map((line) => line.unitPrice),
      [2500, 5000],
    );
  });
  it("rechaza cantidades inválidas y publicaciones repetidas o desconocidas", () => {
    for (const cart of [
      [{ bookId: "a", quantity: 0 }],
      [{ bookId: "x", quantity: 1 }],
      [
        { bookId: "a", quantity: 1 },
        { bookId: "a", quantity: 1 },
      ],
    ])
      assert.throws(() => calculateQuote([book("a")], cart, "publico_general", pickup, at, rates));
  });
  it("impide un pedido público con un sello en S/ 0.00", () => {
    const quote = calculateQuote(
      [book("a", { standardPrice: "0.00" })],
      [{ bookId: "a", quantity: 1 }],
      "publico_general",
      pickup,
      at,
      rates,
    );
    assert.throws(() => assertPayablePublicQuote(quote), /S\/ 0\.00/);
  });
  it("detecta un cambio de precio, no el orden del carrito", () => {
    const cart = [
      { bookId: "a", quantity: 1 },
      { bookId: "b", quantity: 1 },
    ];
    const stamp = (catalog: CatalogBook[], items = cart) =>
      quoteStamp(calculateQuote(catalog, items, "publico_general", pickup, at, rates));
    assert.equal(stamp([book("a"), book("b")]), stamp([book("a"), book("b")], [...cart].reverse()));
    assert.notEqual(stamp([book("a"), book("b")]), stamp([book("a", { standardPrice: "51.00" }), book("b")]));
  });
});
