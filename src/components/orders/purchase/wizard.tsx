"use client";
import type { DeliveryRates } from "@/modules/settings/domain/delivery-rates";
import { scrollWizardTo } from "@/components/orders/purchase/scroll";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { createOrderAction, reviewPricingAction } from "@/app/pedido/actions";
import { sileo } from "sileo";
import { notifyAction } from "@/components/feedback/notify-action";
import { Button } from "@/components/ui/button";
import { calculateQuote, quoteStamp } from "@/modules/orders/domain/pricing";
import {
  initialBuyer,
  initialDelivery,
  type BuyerDraft,
  type CouponOffer,
  type Campus,
  type CartSelection,
  type CatalogBook,
  type DeliveryDraft,
} from "@/modules/orders/domain/types";
import {
  createBuyerSchema,
  createCartSchema,
  createDeliverySchema,
  createOrderDraftSchema,
  consentSchema,
  maxOrderLineQuantity,
} from "@/modules/orders/domain/validation";
import { cn } from "@/shared/utils/cn";
import { CatalogStep } from "@/components/orders/purchase/catalog-step";
import { BuyerStep } from "@/components/orders/purchase/buyer-step";
import { DeliveryStep } from "@/components/orders/purchase/delivery-step";
import { ConfirmationStep } from "@/components/orders/purchase/confirmation-step";
import { OrderConsent } from "@/components/orders/purchase/order-consent";
import { OrderSummary, AccountBreakdown } from "@/components/orders/purchase/summary";
import type { FieldErrors } from "@/components/ui/form-fields";
import type { OrderCreationResult } from "@/modules/orders/domain/submission";

const steps = [
  {
    name: "Publicaciones",
    title: "Elige tus publicaciones",
    description: "Selecciona los títulos y las cantidades que necesitas.",
  },
  {
    name: "Comprador",
    title: "Cuéntanos quién compra",
    description: "Tus datos nos permiten aplicar el precio correspondiente y contactarte.",
  },
  {
    name: "Entrega",
    title: "¿Cómo quieres recibirlas?",
    description: "Elige envío a domicilio o recojo en la biblioteca de un campus.",
  },
  {
    name: "Confirmación",
    title: "Revisa tu pedido",
    description: "Comprueba las publicaciones, tus datos y el detalle de pago por cuenta.",
  },
] as const;

export function OrderWizard({
  initialDeliveryRates,
  catalog,
  campuses,
  initialPricingAt,
  submissionEnabled = false,
}: {
  initialDeliveryRates: DeliveryRates;
  initialPricingAt: number;
  catalog: CatalogBook[];
  campuses: Campus[];
  submissionEnabled?: boolean;
}) {
  const [rates, setRates] = useState(initialDeliveryRates);
  const [pricedCatalog, setPricedCatalog] = useState<CatalogBook[] | null>(null);
  const currentCatalog = pricedCatalog ?? catalog;
  const [pricingAt, setPricingAt] = useState(initialPricingAt);
  const [couponInput, setCouponInput] = useState("");
  const [couponOffer, setCouponOffer] = useState<CouponOffer | null>(null);
  const [couponMessage, setCouponMessage] = useState("");
  const [step, setStep] = useState(0);
  const [submitting, startTransition] = useTransition();
  const requestId = useRef<string | null>(null);
  const sending = useRef(false);
  const router = useRouter();
  const [cart, setCart] = useState<CartSelection[]>([]);
  const [buyer, setBuyer] = useState<BuyerDraft>(initialBuyer);
  const [delivery, setDelivery] = useState<DeliveryDraft>(initialDelivery);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [errorMessage, setErrorMessage] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const wizardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const quote = calculateQuote(currentCatalog, cart, buyer.type, delivery, pricingAt, rates, couponOffer);

  function resetValidation() {
    setErrors({});
    setErrorMessage("");
    setConsentAccepted(false);
    setCouponOffer(null);
    setCouponMessage("");
  }

  function goTo(next: number) {
    if (next < step) {
      setConsentAccepted(false);
      setCouponOffer(null);
      setCouponMessage(couponOffer ? "Vuelve a aplicar el cupón al confirmar el pedido." : "");
    }
    setStep(next);
    setErrors({});
    setErrorMessage("");
    scrollWizardTo(wizardRef.current, headingRef.current);
  }

  function applyCoupon() {
    setCouponMessage("");
    startTransition(async () => {
      const result = await reviewPricingAction({ cart, buyer, delivery, couponCode: couponInput }).catch(() => ({
        success: false as const,
        message: "No pudimos comprobar el cupón. Reintenta.",
      }));
      if (!result.success) {
        setCouponMessage(result.message);
        return;
      }
      setPricedCatalog([
        ...result.catalog,
        ...currentCatalog
          .filter((book) => !result.catalog.some((current) => current.id === book.id))
          .map((book) => ({ ...book, stock: 0 })),
      ]);
      setRates(result.rates);
      setPricingAt(result.at);
      setCouponOffer(result.coupon);
      setConsentAccepted(false);
      if (!result.coupon) {
        setCouponMessage("Ingresa un código para aplicar un cupón.");
        return;
      }
      const priced = calculateQuote(result.catalog, cart, buyer.type, delivery, result.at, result.rates, result.coupon);
      setCouponInput(result.coupon.code);
      setCouponMessage(
        priced.couponApplied
          ? `Cupón ${result.coupon.code} aplicado.`
          : "El precio actual ofrece igual o mayor ahorro. El cupón no se utilizará.",
      );
      if (!priced.couponApplied)
        sileo.info({
          title: "Se conserva el mayor ahorro",
          description:
            "El precio actual ofrece igual o mayor descuento. El cupón no se aplicará ni consumirá un uso en este pedido.",
        });
    });
  }

  function showErrors(issues: { path: PropertyKey[]; message: string }[], showToast = true) {
    const fieldErrors: FieldErrors = {};
    for (const issue of issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    setErrors(fieldErrors);
    setErrorMessage(issues[0]?.message ?? "Revisa los datos para continuar.");
    if (showToast)
      sileo.warning({
        title: "Revisa este paso",
        description: issues[0]?.message ?? "Corrige los campos señalados para continuar.",
      });
    requestAnimationFrame(() => scrollWizardTo(errorRef.current, errorRef.current));
  }

  function quantityChange(book: CatalogBook, quantity: number) {
    const next = Math.max(0, Math.min(book.stock, maxOrderLineQuantity, Math.trunc(quantity)));
    setCart((current) =>
      next === 0
        ? current.filter((item) => item.bookId !== book.id)
        : current.some((item) => item.bookId === book.id)
          ? current.map((item) => (item.bookId === book.id ? { ...item, quantity: next } : item))
          : [...current, { bookId: book.id, quantity: next }],
    );
    resetValidation();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 0) {
      const result = createCartSchema(currentCatalog).safeParse(cart);
      if (!result.success) return showErrors(result.error.issues);
      setCart(result.data);
      goTo(1);
    } else if (step === 1) {
      const result = createBuyerSchema(campuses, false).safeParse(buyer);
      if (!result.success) return showErrors(result.error.issues);
      setBuyer(result.data);
      goTo(2);
    } else if (step === 2) {
      const result = createDeliverySchema(campuses).safeParse(delivery);
      if (!result.success) return showErrors(result.error.issues);
      setDelivery(result.data);
      startTransition(async () => {
        const prices = await reviewPricingAction({ cart, buyer, delivery: result.data }).catch(() => ({
          success: false as const,
          message: "No pudimos actualizar los precios. Reintenta.",
        }));
        if (!prices.success) {
          showErrors([{ path: ["form"], message: prices.message }]);
          return;
        }
        setPricedCatalog([
          ...prices.catalog,
          ...currentCatalog
            .filter((book) => !prices.catalog.some((current) => current.id === book.id))
            .map((book) => ({ ...book, stock: 0 })),
        ]);
        setRates(prices.rates);
        setPricingAt(prices.at);
        setConsentAccepted(false);
        goTo(3);
      });
    } else {
      const result = createOrderDraftSchema(currentCatalog, campuses).safeParse({ cart, buyer, delivery });
      if (!result.success) {
        const firstPath = result.error.issues[0]?.path[0];
        const fiscalIssue =
          firstPath === "buyer" && String(result.error.issues[0]?.path[1] ?? "").startsWith("billing");
        const invalidStep = fiscalIssue ? 3 : firstPath === "cart" ? 0 : firstPath === "buyer" ? 1 : 2;
        setStep(invalidStep);
        showErrors(
          result.error.issues
            .filter((issue) => issue.path[0] === firstPath)
            .map((issue) => ({ ...issue, path: issue.path.slice(1) })),
        );
        return;
      }
      const accepted = consentSchema.safeParse({ accepted: consentAccepted });
      if (!accepted.success) return showErrors(accepted.error.issues);
      if (!submissionEnabled || sending.current) return;
      requestId.current ??= crypto.randomUUID();
      sending.current = true;
      const payload = {
        requestId: requestId.current,
        couponCode: quote.couponApplied?.code ?? "",
        expectedQuote: quoteStamp(quote),
        cart,
        buyer,
        delivery,
        consent: { accepted: consentAccepted },
      };
      startTransition(async () => {
        try {
          const created = await notifyAction<OrderCreationResult>(() => createOrderAction(payload), {
            loading: {
              title: "Enviando pedido",
              description: "Confirmamos los datos, precios y existencias de tus publicaciones.",
            },
            success: {
              title: "Pedido registrado",
              description: "Conserva el enlace de seguimiento para adjuntar tus comprobantes y consultar los avances.",
            },
            error: {
              title: "No se pudo confirmar el pedido",
              description: "Reintenta sin cambiar los datos. El mismo intento evita duplicar el pedido.",
            },
          });
          if (!created.success) {
            showErrors([{ path: ["form"], message: created.message }], false);
            return;
          }
          router.push(`/seguimiento/${created.trackingToken}`);
        } catch {
          showErrors(
            [
              {
                path: ["form"],
                message: "No pudimos confirmar la respuesta. Reintenta sin cambiar tus datos para evitar duplicados.",
              },
            ],
            false,
          );
        } finally {
          sending.current = false;
        }
      });
    }
  }

  return (
    <div
      ref={wizardRef}
      className="grid min-w-0 scroll-mt-6 items-start gap-4 min-[900px]:grid-cols-[minmax(0,1fr)_16rem] min-[1120px]:grid-cols-[minmax(0,1fr)_17.5rem] min-[1120px]:gap-5 min-[1320px]:grid-cols-[minmax(0,1fr)_19rem] min-[1320px]:gap-6 standalone-frame:min-[1120px]:grid-cols-[8.5rem_minmax(0,1fr)_17.5rem] standalone-frame:min-[1320px]:grid-cols-[10rem_minmax(0,1fr)_19rem]"
    >
      <nav
        aria-label="Pasos del pedido"
        className="min-w-0 min-[900px]:col-span-2 standalone-frame:min-[1120px]:col-span-1 standalone-frame:min-[1120px]:sticky standalone-frame:min-[1120px]:top-5"
      >
        <ol className="grid grid-cols-4 divide-x divide-border rounded-sm border border-border bg-white standalone-frame:min-[1120px]:grid-cols-1 standalone-frame:min-[1120px]:divide-x-0 standalone-frame:min-[1120px]:divide-y">
          {steps.map((item, index) => (
            <li key={item.name} className="min-w-0">
              <button
                type="button"
                disabled={index > step || submitting}
                onClick={() => goTo(index)}
                aria-current={index === step ? "step" : undefined}
                className={cn(
                  "flex min-h-14 w-full flex-col items-center justify-center gap-1.5 border-b-2 border-transparent px-px py-1.5 text-[.6875rem] font-medium text-muted-foreground transition-colors focus-visible:outline-offset-[-3px] sm:flex-row sm:gap-2 sm:px-2 sm:text-xs standalone-frame:min-[1120px]:min-h-12 standalone-frame:min-[1120px]:justify-start standalone-frame:min-[1120px]:border-b-0 standalone-frame:min-[1120px]:border-l-2 standalone-frame:min-[1120px]:px-2.5",
                  index === step && "border-primary bg-secondary/70 font-semibold text-primary",
                  index < step && "text-foreground hover:bg-muted",
                )}
              >
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-sm border border-border text-[.6875rem] tabular-nums",
                    index === step
                      ? "border-primary bg-primary text-white"
                      : index < step
                        ? "border-primary/25 bg-secondary/70 text-primary"
                        : "bg-muted/50",
                  )}
                >
                  {index + 1}
                </span>
                {item.name}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <form
        id="order-wizard-form"
        noValidate
        onSubmit={submit}
        className="min-w-0 rounded-sm border border-border bg-white"
        aria-busy={submitting}
      >
        <fieldset disabled={submitting} className="min-w-0">
          <div className="border-b border-border bg-muted/35 px-4 py-4 text-center sm:px-6 sm:py-5">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="scroll-mt-6 text-xl font-semibold tracking-tight outline-none sm:text-2xl"
            >
              {steps[step].title}
            </h2>
            <p className="mx-auto mt-1.5 max-w-lg text-sm leading-6 text-muted-foreground">{steps[step].description}</p>
          </div>
          <div className="min-w-0 p-4 sm:p-6">
            {errorMessage ? (
              <div
                ref={errorRef}
                tabIndex={-1}
                role="alert"
                className="mb-4 rounded-sm border border-destructive/20 bg-destructive/5 p-4 text-sm leading-6 text-destructive outline-none focus-visible:ring-2 focus-visible:ring-destructive"
              >
                <p className="font-semibold">Revisa los datos para continuar</p>
                {Object.keys(errors).length ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {Object.entries(errors).map(([field, message]) => {
                      const targetId =
                        field === "billingRuc"
                          ? "billing-ruc"
                          : field === "billingBusinessName"
                            ? "billing-business"
                            : field === "billingAddress"
                              ? "billing-address"
                              : field === "accepted"
                                ? "privacy-consent"
                                : field === "recipientDocument"
                                  ? "delivery-recipient-document"
                                  : field === "recipientPhone"
                                    ? "delivery-recipient-phone"
                                    : field === "form"
                                      ? null
                                      : step === 0
                                        ? "book-search"
                                        : `${step === 1 ? "buyer" : "delivery"}-${field}`;
                      return (
                        <li key={field}>
                          {targetId ? (
                            <a
                              href={`#${targetId}`}
                              className="inline-flex min-h-11 items-center underline underline-offset-4"
                              onClick={(event) => {
                                const target = document.getElementById(targetId);
                                if (target) {
                                  event.preventDefault();
                                  scrollWizardTo(target.parentElement ?? target, target);
                                }
                              }}
                            >
                              {message}
                            </a>
                          ) : (
                            message
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-2">{errorMessage}</p>
                )}
              </div>
            ) : null}
            <div key={step} className="enter-page">
              {step === 0 ? (
                <CatalogStep
                  at={pricingAt}
                  catalog={currentCatalog}
                  cart={cart}
                  customerType={buyer.type}
                  onQuantity={quantityChange}
                />
              ) : null}
              {step === 1 ? (
                <BuyerStep
                  buyer={buyer}
                  campuses={campuses}
                  errors={errors}
                  onChange={(value) => {
                    setBuyer(value);
                    resetValidation();
                  }}
                />
              ) : null}
              {step === 2 && quote.shippingUnavailable ? (
                <p
                  role="alert"
                  className="mb-4 rounded-sm border border-destructive/20 bg-destructive/5 p-3 text-xs leading-6 text-destructive"
                >
                  El delivery no está disponible para esta zona. Puedes seleccionar recojo en biblioteca.
                </p>
              ) : null}
              {step === 2 ? (
                <DeliveryStep
                  delivery={delivery}
                  campuses={campuses}
                  errors={errors}
                  buyer={buyer}
                  onChange={(value) => {
                    setDelivery(value);
                    if (value.type === "recojo_campus")
                      setBuyer((current) => ({ ...current, billingAddressMode: "custom" }));
                    resetValidation();
                  }}
                />
              ) : null}
              {step === 3 ? (
                <ConfirmationStep
                  buyer={buyer}
                  delivery={delivery}
                  campuses={campuses}
                  errors={errors}
                  onBuyerChange={(value) => {
                    setBuyer(value);
                    resetValidation();
                  }}
                  onEdit={(value) => {
                    setConsentAccepted(false);
                    goTo(value);
                  }}
                />
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/35 px-4 py-3 sm:px-6">
            {step > 0 ? (
              <Button type="button" variant="outline" className="h-11 gap-2 px-3" onClick={() => goTo(step - 1)}>
                <ArrowLeft aria-hidden="true" />
                Volver
              </Button>
            ) : (
              <span />
            )}
            {step < 3 ? (
              <Button type="submit" className="h-11 gap-2 px-5" disabled={step === 0 && currentCatalog.length === 0}>
                Continuar
                <ArrowRight aria-hidden="true" />
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                className="h-11 text-xs text-primary"
                onClick={() =>
                  startTransition(async () => {
                    const prices = await reviewPricingAction({
                      cart,
                      buyer,
                      delivery,
                      couponCode: couponOffer?.code ?? "",
                    }).catch(() => ({
                      success: false as const,
                      message: "No pudimos actualizar los precios. Reintenta.",
                    }));
                    if (!prices.success) {
                      showErrors([{ path: ["form"], message: prices.message }]);
                      return;
                    }
                    setPricedCatalog([
                      ...prices.catalog,
                      ...currentCatalog
                        .filter((book) => !prices.catalog.some((current) => current.id === book.id))
                        .map((book) => ({ ...book, stock: 0 })),
                    ]);
                    setRates(prices.rates);
                    setPricingAt(prices.at);
                    setCouponOffer(prices.coupon);
                    setConsentAccepted(false);
                  })
                }
              >
                Actualizar precios
              </Button>
            )}
          </div>
        </fieldset>
      </form>
      <aside className="min-w-0 space-y-3 min-[900px]:sticky min-[900px]:top-5" aria-label="Resumen y envío del pedido">
        <OrderSummary
          quote={quote}
          editable={step === 0 && !submitting}
          onRemove={(bookId) => {
            setCart((current) => current.filter((item) => item.bookId !== bookId));
            resetValidation();
          }}
          onEdit={step === 3 && !submitting ? () => goTo(0) : undefined}
          confirmation={step === 3}
        />
        {step === 3 ? (
          <details className="group rounded-sm border border-border bg-white">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 text-xs font-medium [&::-webkit-details-marker]:hidden">
              ¿Tienes un cupón?
              <ChevronDown
                className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="border-t border-border p-4">
              <label htmlFor="order-coupon" className="sr-only">
                Código de cupón
              </label>
              <div className="flex gap-2">
                <input
                  id="order-coupon"
                  value={couponInput}
                  onChange={(event) => {
                    setCouponInput(event.target.value.toUpperCase());
                    setCouponOffer(null);
                    setCouponMessage("");
                    setConsentAccepted(false);
                  }}
                  maxLength={32}
                  placeholder="Ingresa tu código"
                  disabled={submitting}
                  className="h-10 min-w-0 flex-1 rounded-sm border border-input px-3 text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="h-10"
                  disabled={submitting || !couponInput.trim()}
                  onClick={applyCoupon}
                >
                  Aplicar
                </Button>
              </div>
              {couponOffer ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="mt-2 h-8 px-0 text-xs text-primary"
                  disabled={submitting}
                  onClick={() => {
                    setCouponOffer(null);
                    setCouponInput("");
                    setCouponMessage("");
                    setConsentAccepted(false);
                  }}
                >
                  Retirar cupón
                </Button>
              ) : null}
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                Promociones y cupones no se combinan. Conservamos la opción con mayor ahorro.
              </p>
              {couponMessage ? (
                <p role="status" className="mt-3 text-xs leading-6 text-primary">
                  {couponMessage}
                </p>
              ) : null}
            </div>
          </details>
        ) : null}
        <AccountBreakdown quote={quote} />
        {step === 3 ? (
          <OrderConsent
            accepted={consentAccepted}
            onAccepted={(value) => {
              setConsentAccepted(value);
              setErrorMessage("");
            }}
            disabled={!consentAccepted || submitting || !submissionEnabled}
            pending={submitting}
            enabled={submissionEnabled}
          />
        ) : null}
      </aside>
    </div>
  );
}
