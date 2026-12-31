import { useState } from "react";
import { BookOpen, Minus, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/modules/orders/domain/money";
import { bookPrice } from "@/modules/orders/domain/pricing";
import { type CatalogBook, type CartSelection, type CustomerKind, type Imprint } from "@/modules/orders/domain/types";
import { maxOrderLineQuantity } from "@/modules/orders/domain/validation";
import { ImprintBadge } from "@/components/catalog/imprint-badge";
import { cn } from "@/shared/utils/cn";

export function CatalogStep({
  catalog,
  cart,
  customerType,
  onQuantity,
  at,
}: {
  at: number;
  catalog: CatalogBook[];
  cart: CartSelection[];
  customerType: CustomerKind;
  onQuantity: (book: CatalogBook, quantity: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Imprint | "todos">("todos");
  const term = search.trim().toLocaleLowerCase("es-PE");
  const filtered = catalog.filter(
    (book) =>
      (filter === "todos" || book.publisherImprint === filter) &&
      `${book.title} ${book.author}`.toLocaleLowerCase("es-PE").includes(term),
  );

  return (
    <div>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <label htmlFor="book-search" className="sr-only">
          Buscar por título o autor
        </label>
        <Input
          id="book-search"
          type="search"
          className="h-11 pl-10"
          placeholder="Buscar título o autor"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <div
        className="mt-3 mb-4 flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Filtrar publicaciones por sello"
      >
        {(["todos", "universidad", "instituto"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              "min-h-11 rounded-sm border border-transparent px-3 text-xs font-medium transition-colors",
              filter === value
                ? "border-primary/25 bg-secondary/75 text-primary"
                : "text-muted-foreground hover:bg-muted",
            )}
          >
            {value === "todos" ? "Todas" : value === "universidad" ? "Universidad" : "Instituto"}
          </button>
        ))}
        <span className="ml-auto text-xs text-muted-foreground" aria-live="polite">
          {filtered.length} {filtered.length === 1 ? "publicación" : "publicaciones"}
        </span>
      </div>
      {catalog.length === 0 ? (
        <div className="rounded-sm border border-border bg-muted/25 px-5 py-9">
          <BookOpen className="size-5 text-muted-foreground" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-semibold">No hay publicaciones disponibles</h3>
          <p className="mt-1.5 max-w-sm text-sm leading-6 text-muted-foreground">
            El catálogo se actualizará pronto. Vuelve a consultar más adelante.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-sm border border-border bg-muted/25 px-5 py-6">
          <p className="text-sm text-muted-foreground">No encontramos publicaciones con esos filtros.</p>
          <Button
            variant="link"
            className="mt-3 h-10"
            onClick={() => {
              setSearch("");
              setFilter("todos");
            }}
          >
            Limpiar búsqueda
          </Button>
        </div>
      ) : (
        <div
          key={`${filter}:${term}`}
          role="region"
          aria-label="Catálogo de publicaciones"
          tabIndex={0}
          className="@container/catalog max-h-[26rem] overflow-y-auto rounded-sm border border-border outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:max-h-[32rem]"
        >
          <div
            aria-hidden="true"
            className="sticky top-0 z-10 hidden grid-cols-[minmax(0,1fr)_5rem_8.5rem] items-center gap-3 border-b border-border bg-muted px-3 py-2 text-xs font-medium text-muted-foreground @min-[29rem]/catalog:grid"
          >
            <span>Publicación</span>
            <span className="text-right">Precio</span>
            <span className="text-right">Cantidad</span>
          </div>
          <ul className="divide-y divide-border">
            {filtered.map((book) => {
              const quantity = cart.find((item) => item.bookId === book.id)?.quantity ?? 0;
              const applied = bookPrice(book, customerType, at);
              const price = applied.unitPrice;
              return (
                <li
                  key={book.id}
                  className={cn(
                    "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-3 px-3 py-3.5 transition-colors @min-[29rem]/catalog:grid-cols-[minmax(0,1fr)_5rem_8.5rem] @min-[29rem]/catalog:items-center",
                    quantity ? "bg-secondary/45" : "bg-white hover:bg-muted/35",
                  )}
                >
                  <div className="col-span-2 min-w-0 @min-[29rem]/catalog:col-span-1">
                    <h3 className="break-words text-sm font-semibold leading-5">{book.title}</h3>
                    <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{book.author}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <ImprintBadge imprint={book.publisherImprint} />
                      {applied.discountPercent ? (
                        <span className="rounded-sm bg-secondary px-1.5 py-0.5 text-xs font-medium text-primary">
                          Promoción · {applied.discountPercent}%
                        </span>
                      ) : null}
                      <span className="text-xs text-muted-foreground">
                        {book.stock > 0 ? `${book.stock} disponibles` : "Agotado"}
                      </span>
                    </div>
                  </div>
                  <p className="self-center text-sm font-semibold tabular-nums @min-[29rem]/catalog:text-right">
                    {formatMoney(price)}
                  </p>
                  <div className="justify-self-end">
                    {quantity ? (
                      <div
                        className="inline-flex items-center rounded-sm border border-border bg-white"
                        role="group"
                        aria-label={`Cantidad de ${book.title}`}
                      >
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-11"
                          aria-label={`Quitar una unidad de ${book.title}`}
                          onClick={() => onQuantity(book, quantity - 1)}
                        >
                          <Minus aria-hidden="true" />
                        </Button>
                        <span className="min-w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">
                          {quantity}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-11"
                          aria-label={`Añadir una unidad de ${book.title}`}
                          disabled={quantity >= Math.min(book.stock, maxOrderLineQuantity)}
                          onClick={() => onQuantity(book, quantity + 1)}
                        >
                          <Plus aria-hidden="true" />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        className="h-11 gap-2 px-3"
                        disabled={book.stock < 1}
                        onClick={() => onQuantity(book, 1)}
                      >
                        <Plus aria-hidden="true" />
                        {book.stock > 0 ? "Añadir" : "Agotado"}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
