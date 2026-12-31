import { InboxSortFields } from "@/components/workspace/inbox-sort-fields";
import { formatOrderNumber } from "@/modules/orders/domain/number";
import { WorkspacePageHeading } from "@/components/workspace/page-heading";
import { ServerSortHeader } from "@/components/workspace/server-sort-header";
import { DetailButton } from "@/components/workspace/detail-button";
import type { Metadata } from "next";
import { Plus } from "lucide-react";
import Link from "next/link";
import { listOrders, unpaidStock } from "@/modules/orders/application/queries";
import { filterSchema, orderLabels } from "@/modules/orders/domain/management";
import { unpaidAfterDays } from "@/modules/orders/domain/unpaid";
import { requirePageAccess } from "@/modules/access/application/session";
import { canAttendOrders } from "@/modules/access/domain/policy";
import { formatMoney, toCents } from "@/modules/orders/domain/money";
import { Field, SelectField } from "@/components/ui/form-fields";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/shared/utils/cn";
import { StatusBadge } from "@/components/orders/management/status-badge";

export const metadata: Metadata = { title: "Atención de pedidos" };
const dateFormat = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Lima",
});
const sortFields = [
  { label: "Pedido", field: "number" },
  { label: "Fecha de solicitud", field: "date" },
  { label: "Comprador", field: "customer" },
  { label: "Tipo de comprador", field: "audience" },
  { label: "Gestor", field: "manager" },
  { label: "Entrega", field: "delivery" },
  { label: "Estado", field: "status" },
  { label: "Importe", field: "amount" },
];
export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePageAccess();
  const filters = filterSchema.parse(await searchParams);
  const [{ rows, total }, unpaid] = await Promise.all([listOrders(filters), unpaidStock()]);
  const pages = Math.max(1, Math.ceil(total / 20));
  const url = (page: number) =>
    `/admin/pedidos?${new URLSearchParams({ q: filters.q, status: filters.status, sort: filters.sort, dir: filters.dir, owner: filters.owner, page: String(page) })}`;
  const clearFilters = `/admin/pedidos?${new URLSearchParams({ owner: filters.owner, sort: filters.sort, dir: filters.dir })}`;
  const filtered = Boolean(filters.q || filters.status);

  return (
    <div className="@container/inbox min-w-0">
      <WorkspacePageHeading
        title="Pedidos"
        description="Revisa los pedidos y gestiona su atención hasta la entrega."
        actions={
          <>
            <span className="text-xs text-muted-foreground tabular-nums">
              {total} {total === 1 ? "pedido" : "pedidos"}
            </span>
            {canAttendOrders(actor) ? (
              <Link
                href="/admin/pedidos/nuevo"
                prefetch={false}
                className={cn(buttonVariants(), "min-h-11 px-3 sm:min-h-9")}
              >
                <Plus aria-hidden="true" />
                Pedido gratuito
              </Link>
            ) : null}
          </>
        }
      />
      <form
        action="/admin/pedidos"
        method="get"
        className="my-5 grid min-w-0 items-end gap-3 border-y border-border py-4 @min-[35rem]/inbox:grid-cols-2 @min-[52rem]/inbox:grid-cols-[minmax(0,1fr)_minmax(9rem,.5fr)_minmax(10rem,.6fr)_auto]"
      >
        <Field
          id="order-search"
          name="q"
          label="Buscar pedido"
          defaultValue={filters.q}
          placeholder="Número, nombre, DNI, RUC o celular"
          maxLength={120}
        />
        <SelectField id="order-owner" name="owner" label="Bandeja" defaultValue={filters.owner}>
          <option value="all">Todos</option>
          <option value="unassigned">Por asignar</option>
          <option value="mine">Mis pedidos</option>
        </SelectField>
        <SelectField id="order-status" name="status" label="Estado" defaultValue={filters.status}>
          <option value="">Todos los estados</option>
          <option value="SIN_PAGO">{`Sin pago hace más de ${unpaidAfterDays} días`}</option>
          {Object.entries(orderLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <InboxSortFields fields={sortFields} sort={filters.sort} dir={filters.dir} />
        <Button type="submit" className="min-h-11 px-4">
          Filtrar
        </Button>
        {filtered && rows.length > 0 ? (
          <Link
            href={clearFilters}
            className="col-span-full inline-flex min-h-8 items-center justify-self-start text-xs font-medium text-primary underline underline-offset-4"
          >
            Limpiar búsqueda y estado
          </Link>
        ) : null}
      </form>

      {unpaid.orders > 0 && filters.status !== "SIN_PAGO" ? (
        <p className="mb-5 rounded-[4px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-900">
          {unpaid.orders === 1 ? "1 pedido sin pago" : `${unpaid.orders} pedidos sin pago`} desde hace más de{" "}
          {unpaidAfterDays} días {unpaid.orders === 1 ? "retiene" : "retienen"} {unpaid.units}{" "}
          {unpaid.units === 1 ? "ejemplar" : "ejemplares"}.{" "}
          <Link
            href="/admin/pedidos?status=SIN_PAGO&sort=date&dir=asc"
            prefetch={false}
            className="font-medium underline underline-offset-4"
          >
            Revisar pedidos
          </Link>
        </p>
      ) : null}

      {rows.length > 0 ? (
        <>
          <ul
            aria-label="Pedidos"
            className="divide-y divide-border rounded-[4px] border border-border @min-[51rem]/inbox:hidden"
          >
            {rows.map((row) => {
              const number = formatOrderNumber(row.number);
              return (
                <li key={row.id} className="px-4 py-3.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-semibold text-primary">{number}</h2>
                    <StatusBadge status={row.attentionStatus} className="text-sm" />
                  </div>
                  <p className="mt-2 break-words font-semibold">{row.name}</p>
                  <p className="mt-1 text-muted-foreground">{dateFormat.format(row.createdAt)}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-y border-border py-2.5">
                    <div>
                      <dt className="text-muted-foreground">Importe</dt>
                      <dd className="mt-1 font-semibold tabular-nums">{formatMoney(toCents(row.total))}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Gestor</dt>
                      <dd className="mt-1 break-words">
                        {row.assignedTo ? row.assignedName || "Gestor" : "Sin asignar"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Entrega</dt>
                      <dd className="mt-1">{row.delivery === "delivery" ? "Domicilio" : "Biblioteca"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Tipo de comprador</dt>
                      <dd className="mt-1">
                        {row.customerType === "comunidad_continental" ? "Comunidad Continental" : "Externo"}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-3 flex justify-end">
                    <DetailButton href={`/admin/pedidos/${row.id}`} context={`pedido ${number}`} className="text-sm" />
                  </div>
                </li>
              );
            })}
          </ul>

          <div
            className="hidden overflow-x-auto rounded-[4px] border border-border @min-[51rem]/inbox:block"
            role="region"
            aria-label="Tabla de pedidos"
            tabIndex={0}
          >
            <table className="w-full min-w-[900px] text-left text-sm">
              <caption className="sr-only">Pedidos, gestor responsable y estado de atención</caption>
              <thead className="border-b border-border bg-muted text-muted-foreground">
                <tr>
                  {sortFields.map(({ label, field }) => (
                    <th
                      key={field}
                      scope="col"
                      aria-sort={filters.sort === field ? (filters.dir === "asc" ? "ascending" : "descending") : "none"}
                      className="px-3 py-2 font-medium"
                    >
                      <ServerSortHeader label={label} field={field} path="/admin/pedidos" filters={filters} />
                    </th>
                  ))}
                  <th scope="col" className="px-3">
                    <span className="sr-only">Ver pedido</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => {
                  const number = formatOrderNumber(row.number);
                  const href = `/admin/pedidos/${row.id}`;
                  return (
                    <tr key={row.id}>
                      <td className="whitespace-nowrap px-3 py-3">
                        <Link
                          href={href}
                          className="font-semibold tabular-nums text-primary underline-offset-4 hover:underline"
                        >
                          {number}
                        </Link>
                      </td>
                      <td className="min-w-28 px-3 py-3 text-muted-foreground">{dateFormat.format(row.createdAt)}</td>
                      <td className="min-w-36 px-3 py-3 font-medium">{row.name}</td>
                      <td className="min-w-24 px-3 py-3">
                        {row.customerType === "comunidad_continental" ? "Comunidad Continental" : "Externo"}
                      </td>
                      <td className="min-w-28 px-3 py-3">
                        {row.assignedTo ? (
                          row.assignedName || "Gestor"
                        ) : (
                          <span className="text-amber-800">Sin asignar</span>
                        )}
                      </td>
                      <td className="min-w-24 px-3 py-3">{row.delivery === "delivery" ? "Domicilio" : "Biblioteca"}</td>
                      <td className="min-w-24 px-3 py-3">
                        <StatusBadge status={row.attentionStatus} className="text-sm" />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums">
                        {formatMoney(toCents(row.total))}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <DetailButton href={href} context={`pedido ${number}`} className="text-sm" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <section aria-labelledby="orders-empty" className="rounded-[4px] border border-border bg-muted/50 p-5 sm:p-6">
          <h2 id="orders-empty" className="text-sm font-semibold">
            {filtered ? "No encontramos pedidos con estos filtros." : "No hay pedidos en esta bandeja."}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {filtered
              ? "Prueba otra búsqueda o limpia el estado seleccionado."
              : "Los pedidos aparecerán aquí cuando se registren o se asignen."}
          </p>
          {filtered ? (
            <Link
              href={clearFilters}
              className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4"
            >
              Limpiar búsqueda y estado
            </Link>
          ) : null}
        </section>
      )}

      {pages > 1 || filters.page > 1 ? (
        <nav
          aria-label="Páginas de pedidos"
          className="mt-4 flex min-h-11 flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="text-muted-foreground tabular-nums">
            Página {filters.page} de {pages}
          </span>
          <div className="flex gap-2">
            {filters.page > 1 ? (
              <Link
                className="inline-flex min-h-11 items-center rounded-[4px] border border-border px-3 font-medium hover:bg-muted"
                href={url(filters.page - 1)}
              >
                Anterior
              </Link>
            ) : null}
            {filters.page < pages ? (
              <Link
                className="inline-flex min-h-11 items-center rounded-[4px] border border-border px-3 font-medium hover:bg-muted"
                href={url(filters.page + 1)}
              >
                Siguiente
              </Link>
            ) : null}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
