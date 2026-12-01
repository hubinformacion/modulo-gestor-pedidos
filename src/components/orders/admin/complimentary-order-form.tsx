"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { Plus, Trash2 } from "lucide-react";
import { notifyAction } from "@/components/feedback/notify-action";
import { BuyerStep } from "@/components/orders/purchase/buyer-step";
import { DeliveryStep } from "@/components/orders/purchase/delivery-step";
import { InvoiceFields } from "@/components/orders/purchase/invoice-fields";
import { Button } from "@/components/ui/button";
import { Field, type FieldErrors } from "@/components/ui/form-fields";
import { Input } from "@/components/ui/input";
import type { ComplimentaryOrderResult } from "@/modules/orders/domain/submission";
import { imprintNames, initialBuyer, initialDelivery, type Campus, type CartSelection, type CatalogBook } from "@/modules/orders/domain/types";
import { createOrderDraftSchema } from "@/modules/orders/domain/validation";
import { formatMoney } from "@/modules/orders/domain/money";

const maximumTitles = 100;
const maximumQuantity = 1000;

function searchText(value: string) {
  return value.toLocaleLowerCase("es-PE").normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

export function ComplimentaryOrderForm({ catalog, campuses, createOrder, onSubmittingChange }: {
  catalog: CatalogBook[];
  campuses: Campus[];
  createOrder: (input: unknown) => Promise<ComplimentaryOrderResult>;
  onSubmittingChange: (sending: boolean) => void;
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
  const matches = query ? available.filter((book) => !cart.some((line) => line.bookId === book.id)
    && searchText(`${book.title} ${book.author} ${book.inventoryCode}`).includes(query)) : [];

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
        if (section === "cart") cartIssue ||= issue.code === "too_small" && field !== undefined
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

    const requestId = attemptId.current ??= crypto.randomUUID();
    submitting.current = true;
    onSubmittingChange(true);
    setError("");
    startTransition(async () => {
      try {
        const response = await notifyAction(() => createOrder({ ...draft, requestId, consent: { accepted } }), {
          loading: { title: "Registrando pedido", description: "Verificamos los datos y la disponibilidad de las publicaciones." },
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
        onSubmittingChange(false);
      }
    });
  }

  return (
    <form noValidate onSubmit={submit}>
      {error ? <div ref={errorSummary} role="alert" tabIndex={-1} className="mx-4 mt-4 scroll-mt-32 rounded-lg border border-destructive/25 bg-destructive/5 p-4 text-sm text-destructive sm:mx-5">{error}</div> : null}
      <fieldset disabled={sending} className="min-w-0">
        <section aria-labelledby="free-publications" className="space-y-4 p-4 sm:p-5">
          <h2 id="free-publications" className="text-base font-semibold">Publicaciones</h2>
          {available.length > 0 ? <>
            <Field ref={searchInput} id="free-book-search" label="Buscar publicación" type="search" placeholder="Título, autor o código"
              value={search} maxLength={120} onChange={(event) => setSearch(event.target.value)} />
            {query ? (
              matches.length ? <ul className="divide-y divide-border rounded-lg border border-border" aria-label="Resultados de búsqueda">
                {matches.slice(0, 6).map((book) => (
                  <li key={book.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium">{book.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{book.inventoryCode} · {imprintNames[book.publisherImprint]} · {book.stock} disponibles</p>
                    </div>
                    <Button type="button" variant="outline" className="h-11 gap-1.5" disabled={cart.length >= maximumTitles} aria-label={`Añadir ${book.title}`}
                      onClick={() => {
                        setCart((current) => [...current, { bookId: book.id, quantity: 1 }]);
                        setPublicationError("");
                        setSearch("");
                        setCatalogMessage(`${book.title} se añadió al pedido.`);
                        searchInput.current?.focus();
                      }}><Plus aria-hidden="true" />Añadir</Button>
                  </li>
                ))}
                {matches.length > 6 ? <li className="px-3 py-2 text-xs text-muted-foreground">Hay más resultados. Escribe más caracteres para acotar la búsqueda.</li> : null}
              </ul> : <p role="status" className="text-sm text-muted-foreground">No hay publicaciones disponibles que coincidan con la búsqueda.</p>
            ) : null}
            <p role="status" className="sr-only">{catalogMessage}</p>
          </> : <p className="text-sm text-muted-foreground">No hay publicaciones con stock disponible.</p>}
          {cart.length >= maximumTitles ? <p className="text-xs text-muted-foreground">Puedes añadir hasta {maximumTitles} títulos por pedido.</p> : null}
          {selected.length > 0 ? <table className="w-full table-fixed text-left text-sm">
            <thead className="border-b border-border bg-muted/30 text-xs text-muted-foreground"><tr>
              <th scope="col" className="px-2 py-2 font-medium">Título</th>
              <th scope="col" className="w-23 px-2 py-2 font-medium">Cantidad</th>
              <th scope="col" className="w-12"><span className="sr-only">Acción</span></th>
            </tr></thead>
            <tbody className="divide-y divide-border">
              {selected.map(({ book, quantity }) => (
                <tr key={book.id}>
                  <td className="break-words px-2 py-2 font-medium">{book.title}<span className="mt-1 block text-xs font-normal text-muted-foreground">{imprintNames[book.publisherImprint]}</span></td>
                  <td className="px-2 py-2">
                    <Input type="number" className="h-11 tabular-nums" aria-label={`Cantidad de ${book.title}`} min={1} max={Math.min(book.stock, maximumQuantity)} value={quantity || ""}
                      onChange={(event) => {
                        const stockLimit = Math.min(book.stock, maximumQuantity);
                        const next = Math.max(0, Math.min(stockLimit, Math.trunc(event.target.valueAsNumber || 0)));
                        setCart((current) => current.map((line) => line.bookId === book.id ? { ...line, quantity: next } : line));
                      }} />
                  </td>
                  <td className="py-2 text-right">
                    <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={`Retirar ${book.title}`}
                      onClick={() => {
                        setCart((current) => current.filter((line) => line.bookId !== book.id));
                        setCatalogMessage(`${book.title} se retiró del pedido.`);
                        searchInput.current?.focus();
                      }}><Trash2 aria-hidden="true" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table> : null}
          {publicationError ? <p className="text-sm text-destructive">{publicationError}</p> : null}
        </section>
        <section aria-labelledby="free-buyer" className="space-y-4 border-t border-border p-4 sm:p-5">
          <h2 id="free-buyer" className="text-base font-semibold">Datos del comprador</h2>
          <BuyerStep buyer={buyer} campuses={campuses} errors={buyerErrors} onChange={setBuyer} staffRegistration />
        </section>
        <section aria-labelledby="free-delivery" className="space-y-4 border-t border-border p-4 sm:p-5">
          <h2 id="free-delivery" className="text-base font-semibold">Entrega</h2>
          <DeliveryStep delivery={delivery} campuses={campuses} errors={deliveryErrors} buyer={buyer} staffRegistration
            onChange={(value) => {
              setDelivery(value);
              if (value.type === "recojo_campus") setBuyer((current) => ({ ...current, billingAddressMode: "custom" }));
            }} />
        </section>
        <InvoiceFields buyer={buyer} delivery={delivery} errors={buyerErrors} onChange={setBuyer} staffRegistration />
        <section aria-labelledby="free-summary" className="min-w-0 border-t border-border">
          <div className="p-4 sm:p-5">
            <h2 id="free-summary" className="text-base font-semibold">Resumen del pedido</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Títulos</dt><dd className="tabular-nums">{selected.length}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Ejemplares</dt><dd className="tabular-nums">{selected.reduce((sum, line) => sum + line.quantity, 0)}</dd></div>
              <div className="flex justify-between gap-3 border-t border-border pt-2 font-semibold"><dt>Total</dt><dd className="tabular-nums text-primary">{formatMoney(0)}</dd></div>
            </dl>
          </div>
          <div className="space-y-4 border-t border-border bg-muted/20 p-4 sm:p-5">
            <div>
              <div className="flex min-h-11 items-start gap-2.5">
                <input type="checkbox" id="free-privacy-consent" checked={accepted} required aria-invalid={consentError}
                  aria-describedby={consentError ? "free-consent-error" : undefined} className="mt-1 size-4 shrink-0 accent-primary"
                  onChange={(event) => { setAccepted(event.target.checked); setConsentError(false); }} />
                <label htmlFor="free-privacy-consent" className="cursor-pointer text-sm leading-relaxed">Confirmo que el comprador aceptó la política de privacidad y autorizó el tratamiento de sus datos personales.</label>
              </div>
              <a href="https://ucontinental.edu.pe/politica-de-privacidad/" target="_blank" rel="noopener noreferrer" className="ml-6 inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4">Consultar la política de privacidad</a>
              {consentError ? <p id="free-consent-error" className="text-xs text-destructive">Confirma la autorización del comprador.</p> : null}
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              <Dialog.Close render={<Button type="button" variant="outline" className="h-11" disabled={sending} />}>Cancelar</Dialog.Close>
              <Button type="submit" className="h-11" disabled={sending || !available.length}>{sending ? "Registrando…" : "Registrar pedido gratuito"}</Button>
            </div>
          </div>
        </section>
      </fieldset>
    </form>
  );
}
