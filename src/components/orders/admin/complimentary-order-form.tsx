"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { notifyAction } from "@/components/feedback/notify-action";
import { BuyerStep } from "@/components/orders/purchase/buyer-step";
import { DeliveryStep } from "@/components/orders/purchase/delivery-step";
import { InvoiceFields } from "@/components/orders/purchase/invoice-fields";
import { Button } from "@/components/ui/button";
import { Field, type FieldErrors } from "@/components/ui/form-fields";
import { Input } from "@/components/ui/input";
import type { ComplimentaryOrderResult } from "@/modules/orders/domain/submission";
import {
  imprintNames,
  initialBuyer,
  initialDelivery,
  type Campus,
  type CartSelection,
  type CatalogBook,
} from "@/modules/orders/domain/types";
import { createOrderDraftSchema, maxOrderLineQuantity } from "@/modules/orders/domain/validation";
import { formatMoney } from "@/modules/orders/domain/money";

const maximumTitles = 100;

function searchText(value: string) {
  return value
    .toLocaleLowerCase("es-PE")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

export function ComplimentaryOrderForm({
  catalog,
  campuses,
  createOrder,
}: {
  catalog: CatalogBook[];
  campuses: Campus[];
  createOrder: (input: unknown) => Promise<ComplimentaryOrderResult>;
}) {
  const router = useRouter();
  const [sending, startTransition] = useTransition();
  const submitting = useRef(false);
  const attemptId = useRef<string | null>(null);
  const errorSummary = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [cart, setCart] = useState<CartSelection[]>([]);
  const [buyer, setBuyer] = useState(initialBuyer);
  const [delivery, setDelivery] = useState(initialDelivery);
  const [accepted, setAccepted] = useState(false);
  const [search, setSearch] = useState("");
  const [buyerErrors, setBuyerErrors] = useState<FieldErrors>({});
  const [deliveryErrors, setDeliveryErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [publicationError, setPublicationError] = useState("");
  const [consentError, setConsentError] = useState(false);
  const [catalogMessage, setCatalogMessage] = useState("");
  const available = catalog.filter((book) => book.stock > 0);
  const booksById = new Map(available.map((book) => [book.id, book]));
  const selected = cart.flatMap((line) => {
    const book = booksById.get(line.bookId);
    return book ? [{ book, quantity: line.quantity }] : [];
  });
  const query = searchText(search.trim());
  const matches = query
    ? available.filter(
        (book) =>
          !cart.some((line) => line.bookId === book.id) &&
          searchText(`${book.title} ${book.author} ${book.inventoryCode}`).includes(query),
      )
    : [];

  function showError(message: string) {
    setError(message);
    requestAnimationFrame(() => errorSummary.current?.focus());
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    const draft = { cart, buyer, delivery };
    const result = createOrderDraftSchema(catalog, campuses).safeParse(draft);
    const buyerIssues: FieldErrors = {};
    const deliveryIssues: FieldErrors = {};
    let cartIssue = "";
    if (!result.success) {
      for (const issue of result.error.issues) {
        const [section, field] = issue.path;
        if (section === "buyer") buyerIssues[String(field)] ??= issue.message;
        if (section === "delivery") deliveryIssues[String(field)] ??= issue.message;
        if (section === "cart")
          cartIssue ||=
            issue.code === "too_small" && field !== undefined
              ? "Indica una cantidad mayor que cero para cada publicación."
              : issue.message;
      }
    }
    setBuyerErrors(buyerIssues);
    setDeliveryErrors(deliveryIssues);
    setPublicationError(cartIssue);
    setConsentError(!accepted);
    if (!result.success || !accepted) {
      showError("Revisa los campos señalados para registrar el pedido.");
      return;
    }

    const requestId = (attemptId.current ??= crypto.randomUUID());
    submitting.current = true;
    setError("");
    startTransition(async () => {
      try {
        const response = await notifyAction(() => createOrder({ ...draft, requestId, consent: { accepted } }), {
          loading: {
            title: "Registrando pedido",
            description: "Verificamos los datos y la disponibilidad de las publicaciones.",
          },
          success: { title: "Pedido gratuito registrado", description: "Ya puedes gestionar su distribución." },
          error: { title: "No se pudo registrar el pedido", description: "Conserva los datos y vuelve a intentarlo." },
        });
        if (!response.success) {
          showError(response.message);
          return;
        }
        router.push(`/admin/pedidos/${response.orderId}`);
      } catch {
        showError("No pudimos confirmar la respuesta. Reintenta con los mismos datos para evitar duplicados.");
      } finally {
        submitting.current = false;
      }
    });
  }

  const units = selected.reduce((sum, line) => sum + line.quantity, 0);
  const summary = [
    { label: "Títulos", value: selected.length },
    { label: "Ejemplares", value: units },
    { label: "Entrega", value: delivery.type === "recojo_campus" ? "Recojo en campus" : "Envío a domicilio" },
    { label: "Comprobante", value: buyer.wantsInvoice ? "Factura" : "Boleta" },
  ];

  return (
    <form noValidate onSubmit={submit} className="@container/free-order" aria-busy={sending}>
      <fieldset disabled={sending} className="min-w-0">
        <div className="grid min-w-0 items-start gap-5 @min-[53rem]/free-order:grid-cols-[minmax(0,1fr)_minmax(17rem,29%)]">
          <div className="min-w-0 space-y-5">
            {error ? (
              <div
                ref={errorSummary}
                role="alert"
                tabIndex={-1}
                className="scroll-mt-20 rounded-sm border border-destructive/25 bg-destructive/5 p-4 text-sm text-destructive"
              >
                {error}
              </div>
            ) : null}
            <section aria-labelledby="free-publications" className="min-w-0 rounded-sm border border-border">
              <header className="border-b border-border bg-muted/40 px-4 py-3 sm:px-5">
                <h2 id="free-publications" className="text-base font-semibold">
                  Publicaciones
                </h2>
              </header>
              <div className="space-y-4 p-4 sm:p-5">
                {available.length > 0 ? (
                  <>
                    <Field
                      ref={searchInput}
                      id="free-book-search"
                      label="Buscar publicación"
                      type="search"
                      placeholder="Título, autor o código"
                      value={search}
                      maxLength={120}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                    {query ? (
                      matches.length ? (
                        <ul
                          className="divide-y divide-border rounded-lg border border-border"
                          aria-label="Resultados de búsqueda"
                        >
                          {matches.slice(0, 6).map((book) => (
                            <li key={book.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                              <div className="min-w-0 flex-1">
                                <p className="break-words text-sm font-medium">{book.title}</p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                  {book.inventoryCode} · {imprintNames[book.publisherImprint]} · {book.stock}{" "}
                                  disponibles
                                </p>
                              </div>
                              <Button
                                type="button"
                                variant="outline"
                                className="h-11 gap-1.5"
                                disabled={cart.length >= maximumTitles}
                                aria-label={`Añadir ${book.title}`}
                                onClick={() => {
                                  setCart((current) => [...current, { bookId: book.id, quantity: 1 }]);
                                  setPublicationError("");
                                  setSearch("");
                                  setCatalogMessage(`${book.title} se añadió al pedido.`);
                                  searchInput.current?.focus();
                                }}
                              >
                                <Plus aria-hidden="true" />
                                Añadir
                              </Button>
                            </li>
                          ))}
                          {matches.length > 6 ? (
                            <li className="px-3 py-2 text-xs text-muted-foreground">
                              Hay más resultados. Escribe más caracteres para acotar la búsqueda.
                            </li>
                          ) : null}
                        </ul>
                      ) : (
                        <p role="status" className="text-sm text-muted-foreground">
                          No hay publicaciones disponibles que coincidan con la búsqueda.
                        </p>
                      )
                    ) : null}
                    <p role="status" className="sr-only">
                      {catalogMessage}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">No hay publicaciones con stock disponible.</p>
                )}
                {cart.length >= maximumTitles ? (
                  <p className="text-xs text-muted-foreground">
                    Puedes añadir hasta {maximumTitles} títulos por pedido.
                  </p>
                ) : null}
                {selected.length > 0 ? (
                  <table className="w-full table-fixed text-left text-sm">
                    <thead className="border-b border-border bg-muted/30 text-xs text-muted-foreground">
                      <tr>
                        <th scope="col" className="px-2 py-2 font-medium">
                          Título
                        </th>
                        <th scope="col" className="w-23 px-2 py-2 font-medium">
                          Cantidad
                        </th>
                        <th scope="col" className="w-12">
                          <span className="sr-only">Acción</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {selected.map(({ book, quantity }) => (
                        <tr key={book.id}>
                          <td className="break-words px-2 py-2 font-medium">
                            {book.title}
                            <span className="mt-1 block text-xs font-normal text-muted-foreground">
                              {imprintNames[book.publisherImprint]}
                            </span>
                          </td>
                          <td className="px-2 py-2">
                            <Input
                              type="number"
                              className="h-11 tabular-nums"
                              aria-label={`Cantidad de ${book.title}`}
                              min={1}
                              max={Math.min(book.stock, maxOrderLineQuantity)}
                              value={quantity || ""}
                              onChange={(event) => {
                                const stockLimit = Math.min(book.stock, maxOrderLineQuantity);
                                const next = Math.max(
                                  0,
                                  Math.min(stockLimit, Math.trunc(event.target.valueAsNumber || 0)),
                                );
                                setCart((current) =>
                                  current.map((line) => (line.bookId === book.id ? { ...line, quantity: next } : line)),
                                );
                              }}
                            />
                          </td>
                          <td className="py-2 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-11"
                              aria-label={`Retirar ${book.title}`}
                              onClick={() => {
                                setCart((current) => current.filter((line) => line.bookId !== book.id));
                                setCatalogMessage(`${book.title} se retiró del pedido.`);
                                searchInput.current?.focus();
                              }}
                            >
                              <Trash2 aria-hidden="true" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}
                {publicationError ? <p className="text-sm text-destructive">{publicationError}</p> : null}
              </div>
            </section>
            <div className="rounded-sm border border-border">
              <header className="border-b border-border bg-muted/40 px-4 py-3 sm:px-5">
                <h2 className="text-base font-semibold">Datos del pedido</h2>
              </header>
              <section aria-labelledby="free-buyer" className="space-y-4 p-4 sm:p-5">
                <h3 id="free-buyer" className="text-sm font-semibold">
                  Datos del comprador
                </h3>
                <BuyerStep
                  buyer={buyer}
                  campuses={campuses}
                  errors={buyerErrors}
                  onChange={setBuyer}
                  staffRegistration
                />
              </section>
              <section aria-labelledby="free-delivery" className="space-y-4 border-t border-border p-4 sm:p-5">
                <h3 id="free-delivery" className="text-sm font-semibold">
                  Entrega
                </h3>
                <DeliveryStep
                  delivery={delivery}
                  campuses={campuses}
                  errors={deliveryErrors}
                  buyer={buyer}
                  staffRegistration
                  onChange={(value) => {
                    setDelivery(value);
                    if (value.type === "recojo_campus")
                      setBuyer((current) => ({ ...current, billingAddressMode: "custom" }));
                  }}
                />
              </section>
              <InvoiceFields
                buyer={buyer}
                delivery={delivery}
                errors={buyerErrors}
                onChange={setBuyer}
                staffRegistration
              />
            </div>
          </div>

          <aside
            aria-labelledby="free-summary"
            className="min-w-0 rounded-sm border border-border bg-background @min-[53rem]/free-order:top-[4.75rem] @min-[53rem]/free-order:[@media(min-height:43rem)]:sticky"
          >
            <header className="border-b border-border bg-muted/40 px-4 py-3 sm:px-5">
              <h2 id="free-summary" className="text-base font-semibold">
                Resumen del pedido
              </h2>
            </header>
            <dl className="divide-y divide-border px-4 py-2 text-sm sm:px-5">
              {summary.map(({ label, value }) => (
                <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-right font-medium tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex items-baseline justify-between gap-3 border-y border-border bg-secondary/60 px-4 py-3 sm:px-5">
              <span className="text-sm font-semibold">Total del pedido</span>
              <strong className="text-xl font-semibold tabular-nums text-primary">{formatMoney(0)}</strong>
            </div>
            <div className="space-y-3 p-4 sm:p-5">
              <div>
                <label
                  htmlFor="free-privacy-consent"
                  className="flex min-h-11 cursor-pointer items-start gap-2.5 text-sm leading-5"
                >
                  <input
                    type="checkbox"
                    id="free-privacy-consent"
                    checked={accepted}
                    required
                    aria-invalid={consentError}
                    aria-describedby={consentError ? "free-consent-error" : undefined}
                    className="mt-0.5 size-4 shrink-0 accent-primary"
                    onChange={(event) => {
                      setAccepted(event.target.checked);
                      setConsentError(false);
                    }}
                  />
                  Confirmo que el comprador aceptó la política de privacidad y autorizó el tratamiento de sus datos.
                </label>
                <a
                  href="https://ucontinental.edu.pe/politica-de-privacidad/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-6 inline-flex min-h-11 items-center text-xs font-medium text-primary underline underline-offset-4"
                >
                  Consultar la política de privacidad
                </a>
                {consentError ? (
                  <p id="free-consent-error" className="text-xs text-destructive">
                    Confirma la autorización del comprador.
                  </p>
                ) : null}
              </div>
              <Button type="submit" className="h-11 w-full" disabled={sending || !available.length}>
                {sending ? "Registrando…" : "Registrar pedido gratuito"}
              </Button>
            </div>
          </aside>
        </div>
      </fieldset>
    </form>
  );
}
