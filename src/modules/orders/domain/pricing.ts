import { resolveShippingZone } from "@/modules/orders/domain/geography";
import { toCents } from "@/modules/orders/domain/money";
import { OrderInputError } from "@/modules/orders/domain/submission";
import { imprintNames } from "@/modules/orders/domain/types";
import type {
  CartSelection,
  CatalogBook,
  CouponOffer,
  CustomerKind,
  DeliveryDraft,
  Imprint,
} from "@/modules/orders/domain/types";
import type { DeliveryRates } from "@/modules/settings/domain/delivery-rates";

export const complimentaryDeliveryRates: DeliveryRates = { lima_callao: 0, provincia: 0 };

export function asComplimentaryBook<T extends CatalogBook>(book: T) {
  return { ...book, standardPrice: "0.00", communityPrice: "0.00", promotions: undefined };
}

export function bookPrice(book: CatalogBook, customer: CustomerKind, at = Date.now()) {
  const baseUnitPrice = toCents(customer === "comunidad_continental" ? book.communityPrice : book.standardPrice);
  const offer = book.promotions
    ?.filter((rule) => Date.parse(rule.startsAt) <= at && Date.parse(rule.endsAt) > at)
    .map((rule) => ({
      ...rule,
      percent: customer === "comunidad_continental" ? rule.communityPercent : rule.publicPercent,
    }))
    .filter((rule) => rule.percent > 0)
    .sort((a, b) => b.percent - a.percent || a.id.localeCompare(b.id))[0];
  const unitPrice = offer
    ? Math.max(baseUnitPrice > 0 ? 1 : 0, Math.round((baseUnitPrice * (100 - offer.percent)) / 100))
    : baseUnitPrice;
  const discount = baseUnitPrice - unitPrice;
  return {
    baseUnitPrice,
    unitPrice,
    discountPercent: discount > 0 ? (offer?.percent ?? 0) : 0,
    promotionId: discount > 0 ? (offer?.id ?? null) : null,
    promotionName: discount > 0 ? (offer?.name ?? null) : null,
  };
}

export function calculateQuote(
  catalog: CatalogBook[],
  cart: CartSelection[],
  customer: CustomerKind,
  delivery: Pick<DeliveryDraft, "type" | "district">,
  at: number,
  rates: DeliveryRates,
  coupon?: CouponOffer | null,
) {
  const catalogById = new Map(catalog.map((book) => [book.id, book]));
  const seen = new Set<string>();
  let lines = cart.map((item) => {
    const book = catalogById.get(item.bookId);
    if (!book || seen.has(item.bookId) || !Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new Error("Revisa las publicaciones y sus cantidades.");
    }
    seen.add(item.bookId);
    const price = bookPrice(book, customer, at);
    const unitPrice = price.unitPrice;
    const subtotal = unitPrice * item.quantity;
    if (!Number.isSafeInteger(subtotal)) throw new Error("Importe fuera de rango.");
    return {
      book,
      quantity: item.quantity,
      ...price,
      subtotal,
      discount: (price.baseUnitPrice - unitPrice) * item.quantity,
    };
  });
  let couponApplied: CouponOffer | null = null;
  if (coupon) {
    const couponLines = lines.map((line) => {
      const eligible = coupon.scope === "all" || coupon.bookIds.includes(line.book.id);
      const unitPrice = eligible
        ? Math.max(line.baseUnitPrice > 0 ? 1 : 0, Math.round((line.baseUnitPrice * (100 - coupon.percent)) / 100))
        : line.baseUnitPrice;
      return {
        ...line,
        unitPrice,
        subtotal: unitPrice * line.quantity,
        discount: (line.baseUnitPrice - unitPrice) * line.quantity,
        discountPercent: line.baseUnitPrice > unitPrice ? coupon.percent : 0,
        promotionId: null,
        promotionName: null,
      };
    });
    // Mutually exclusive whole-cart alternatives. Ties retain promotions.
    if (
      couponLines.reduce((sum, line) => sum + line.discount, 0) > lines.reduce((sum, line) => sum + line.discount, 0)
    ) {
      lines = couponLines;
      couponApplied = coupon;
    }
  }
  const hasUniversidad = lines.some((line) => line.book.publisherImprint === "universidad");
  const hasInstituto = lines.some((line) => line.book.publisherImprint === "instituto");
  const orderType: "solo_universidad" | "solo_instituto" | "mixto" | null =
    hasUniversidad && hasInstituto
      ? "mixto"
      : hasUniversidad
        ? "solo_universidad"
        : hasInstituto
          ? "solo_instituto"
          : null;
  const zone = resolveShippingZone(delivery.district);
  const shippingUnavailable = delivery.type === "delivery" && zone !== "" && rates[zone] === undefined;
  const shippingKnown = delivery.type === "recojo_campus" || (zone !== "" && !shippingUnavailable);
  const shippingCost = lines.length === 0 || delivery.type === "recojo_campus" || zone === "" ? 0 : (rates[zone] ?? 0);
  const accounts = (Object.keys({ universidad: 0, instituto: 0 }) as Imprint[])
    .filter((imprint) => lines.some((line) => line.book.publisherImprint === imprint))
    .map((imprint) => {
      const subtotal = lines
        .filter((line) => line.book.publisherImprint === imprint)
        .reduce((sum, line) => sum + line.subtotal, 0);
      const shipping = imprint === (hasUniversidad ? "universidad" : "instituto") ? shippingCost : 0;
      return { imprint, subtotal, shipping, total: subtotal + shipping };
    });
  const discountTotal = lines.reduce((sum, line) => sum + line.discount, 0);
  const subtotal = accounts.reduce((sum, account) => sum + account.subtotal, 0);
  const total = subtotal + shippingCost;
  if (!Number.isSafeInteger(total)) throw new Error("Importe fuera de rango.");
  return {
    lines,
    accounts,
    orderType,
    couponApplied,
    discountTotal,
    originalSubtotal: subtotal + discountTotal,
    subtotal,
    shippingCost,
    shippingKnown,
    shippingUnavailable,
    total,
    quantity: lines.reduce((sum, line) => sum + line.quantity, 0),
  };
}

export type OrderQuote = ReturnType<typeof calculateQuote>;

export function assertPayablePublicQuote(quote: OrderQuote) {
  const unpaidImprints = quote.accounts.filter(({ total }) => total === 0).map(({ imprint }) => imprintNames[imprint]);
  if (unpaidImprints.length) {
    throw new OrderInputError(
      `El importe de ${unpaidImprints.join(" y ")} es S/ 0.00. Ajusta la selección o contacta a Fondo Editorial para coordinar una distribución gratuita.`,
    );
  }
}

// UI expectation is compared only for consent/staleness, never used as pricing.
export function quoteStamp(quote: OrderQuote) {
  return JSON.stringify({
    items: quote.lines
      .map((line) => [line.book.id, line.quantity, line.unitPrice, line.promotionId])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    shipping: quote.shippingCost,
    coupon: quote.couponApplied?.code ?? undefined,
  });
}
