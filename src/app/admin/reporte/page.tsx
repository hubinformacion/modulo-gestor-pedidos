import { DateRangePicker } from "@/components/ui/date-range-picker";
import { Select } from "@/components/ui/select";
import { WorkspacePageHeading } from "@/components/workspace/page-heading";
import { SortableTable } from "@/components/workspace/sortable-table";
import Link from "next/link";
import { AlertCircle, ArrowUpRight } from "lucide-react";
import { requirePageAccess } from "@/modules/access/application/session";
import { getDashboard, dashboardManagers } from "@/modules/reporting/application/dashboard";
import { dashboardFiltersSchema, dashboardTabSchema, peruToday } from "@/modules/reporting/domain/validation";
import type { DurationMetric } from "@/modules/reporting/domain/types";
import { formatMoney } from "@/modules/orders/domain/money";
import { TrendChart } from "@/components/reporting/charts";
import { Button } from "@/components/ui/button";
export const metadata = { title: "Reporte", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
const number = new Intl.NumberFormat("es-PE");
function duration(metric: DurationMetric) {
  if (metric.hours === null || !metric.sample) return "Sin datos";
  return metric.hours < 24
    ? `${number.format(Math.round(metric.hours * 10) / 10)} h`
    : `${number.format(Math.round((metric.hours / 24) * 10) / 10)} días`;
}
function Metrics({
  label,
  values,
}: {
  label: string;
  values: { title: string; value: string | number; detail: string }[];
}) {
  return (
    <dl aria-label={label} className="workspace-stock-metrics">
      {values.map(({ title, value, detail }) => (
        <div key={title} className="workspace-stock-metric">
          <dt className="text-xs font-medium text-muted-foreground">{title}</dt>
          <dd>
            <strong className="tabular-nums">{value}</strong>
            <p>{detail}</p>
          </dd>
        </div>
      ))}
    </dl>
  );
}

const fieldClass = "h-10 w-full rounded-lg border border-border bg-white px-3 text-sm focus-visible:outline-primary";
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePageAccess();
  const today = peruToday();
  const schema = dashboardFiltersSchema(today);
  const query = await searchParams;
  const tab = dashboardTabSchema.parse(query.tab);
  const parsed = schema.safeParse(query);
  const filters = parsed.success ? parsed.data : schema.parse({});
  const [data, managers] = await Promise.all([
    getDashboard(filters),
    tab === "inventario" ? Promise.resolve([]) : dashboardManagers(),
  ]);
  const tabs = [
    { value: "pedidos", label: "Pedidos e importes", detail: "Volumen y evolución" },
    { value: "atencion", label: "Atención", detail: "Carga y tiempos del equipo" },
    { value: "inventario", label: "Inventario", detail: "Disponibilidad de publicaciones" },
  ] as const;
  function tabHref(value: string) {
    return `/admin/reporte?${new URLSearchParams({ ...filters, tab: value }).toString()}`;
  }
  const { period, live, stock, times } = data;
  const metrics = [
    { title: "Pedidos registrados", value: number.format(period.count), detail: "Incluye cancelados" },
    {
      title: "Importe solicitado",
      value: formatMoney(period.requestedCents),
      detail: "Pedidos vigentes · incluye envío",
    },
    { title: "Pago verificado", value: formatMoney(period.verifiedCents), detail: "Solo sellos con pago aprobado" },
    {
      title: "Pedidos entregados",
      value: number.format(period.delivered),
      detail: `${formatMoney(period.deliveredCents)} · ${period.count ? Math.round((period.delivered / period.count) * 100) : 0}% del período`,
    },
  ];
  const states = [
    { title: "Esperando pago", value: live.waiting },
    { title: "En revisión", value: live.review },
    { title: "En distribución", value: live.distribution },
    { title: "Despachados / listos para recojo", value: live.dispatched },
  ];
  return (
    <div className="@container space-y-7">
      <WorkspacePageHeading
        title="Reporte"
        description="Pedidos, atención e inventario en un solo espacio."
        actions={
          <span className="text-right text-xs leading-5 text-muted-foreground">
            Actualizado
            <br />
            {new Intl.DateTimeFormat("es-PE", {
              timeZone: "America/Lima",
              dateStyle: "short",
              timeStyle: "short",
            }).format(new Date(data.asOf))}
          </span>
        }
      />
      <nav aria-label="Secciones del reporte" className="workspace-section-tabs">
        {tabs.map((item) => (
          <Link
            key={item.value}
            id={`dashboard-${item.value}`}
            href={tabHref(item.value)}
            scroll={false}
            prefetch={false}
            aria-current={tab === item.value ? "page" : undefined}
            className="workspace-section-tab"
          >
            {item.label}
            <span className="workspace-section-tab-description">{item.detail}</span>
          </Link>
        ))}
      </nav>
      <form
        action="/admin/reporte"
        className={`workspace-compact-filters grid items-end gap-3 ${tab === "inventario" ? "sm:grid-cols-[minmax(0,20rem)_auto] sm:justify-start" : "sm:grid-cols-2 xl:grid-cols-[minmax(17rem,1.4fr)_minmax(10rem,1fr)_minmax(10rem,1fr)_auto]"}`}
      >
        <input type="hidden" name="tab" value={tab} />
        {tab !== "inventario" ? (
          <>
            <div className="min-w-0">
              <label htmlFor="summary-period" className="mb-2 block text-xs font-medium">
                Período
              </label>
              <DateRangePicker
                id="summary-period"
                fromName="from"
                toName="to"
                required
                maxDays={366}
                defaultValue={{ from: filters.from, to: filters.to }}
                className={fieldClass}
              />
            </div>
          </>
        ) : (
          <>
            <input type="hidden" name="from" value={filters.from} />
            <input type="hidden" name="to" value={filters.to} />
          </>
        )}
        <div className="min-w-0">
          <label htmlFor="summary-imprint" className="mb-2 block text-xs font-medium">
            Sello editorial
          </label>
          <Select
            id="summary-imprint"
            name="imprint"
            defaultValue={filters.imprint}
            className={`${fieldClass} cursor-pointer`}
          >
            <option value="">Ambos sellos</option>
            <option value="universidad">Universidad</option>
            <option value="instituto">Instituto</option>
          </Select>
        </div>
        {tab !== "inventario" ? (
          <div className="min-w-0">
            <label htmlFor="summary-manager" className="mb-2 block text-xs font-medium">
              Gestor
            </label>
            <Select
              id="summary-manager"
              name="manager"
              defaultValue={filters.manager}
              className={`${fieldClass} cursor-pointer`}
            >
              <option value="">Todo el equipo</option>
              {managers.map((manager) => (
                <option key={manager.id} value={manager.email}>
                  {manager.email}
                </option>
              ))}
            </Select>
          </div>
        ) : (
          <input type="hidden" name="manager" value={filters.manager} />
        )}
        <Button type="submit" className="h-10 cursor-pointer">
          Aplicar
        </Button>
      </form>
      {!parsed.success ? (
        <p role="alert" className="text-sm text-destructive">
          {parsed.error.issues[0]?.message} Mostramos el mes actual.
        </p>
      ) : null}
      <section id="dashboard-panel" aria-labelledby={`dashboard-${tab}`} className="space-y-6">
        {tab === "pedidos" ? (
          <>
            <Metrics label="Indicadores del período" values={metrics} />
            <div className="workspace-panel-grid">
              <div className="min-w-0 space-y-6">
                <section aria-labelledby="report-trend" className="border-b border-border pb-5">
                  <h2 id="report-trend" className="text-base font-semibold">
                    Evolución de pedidos
                  </h2>
                  <p className="mb-3 mt-1 text-xs text-muted-foreground">Por fecha de registro, en horario de Perú.</p>
                  <TrendChart trend={data.trend} />
                  <details className="mt-3 text-sm">
                    <summary className="text-primary">Consultar los datos de la gráfica</summary>
                    <div className="mt-3 max-h-48 overflow-auto">
                      <SortableTable className="w-full min-w-[20rem] text-left text-xs">
                        <caption className="sr-only">Pedidos e importes diarios</caption>
                        <thead>
                          <tr>
                            {["Fecha", "Pedidos", "Solicitado", "Verificado"].map((label) => (
                              <th key={label} scope="col" className="px-2">
                                {label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {data.trend.map((row) => (
                            <tr key={row.day}>
                              <td data-sort-value={row.day} className="px-2 py-2">
                                {row.day}
                              </td>
                              <td className="px-2">{row.count}</td>
                              <td className="px-2">{formatMoney(row.requestedCents)}</td>
                              <td className="px-2">{formatMoney(row.verifiedCents)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </SortableTable>
                    </div>
                  </details>
                </section>
                <section aria-labelledby="report-money">
                  <h2 id="report-money" className="text-base font-semibold">
                    Importes del período
                  </h2>
                  <p className="mb-3 mt-1 text-xs text-muted-foreground">
                    Solicitado en línea continua y verificado en línea discontinua.
                  </p>
                  <TrendChart trend={data.trend} money />
                </section>
              </div>
              <aside aria-labelledby="report-publications" className="workspace-context">
                <h2 id="report-publications" className="text-base font-semibold">
                  Publicaciones más solicitadas
                </h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Unidades en pedidos vigentes del período.
                </p>
                <ol className="mt-3 divide-y divide-border border-y border-border">
                  {data.topBooks.map((book, index) => (
                    <li key={book.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 py-2.5 text-sm">
                      <span className="font-mono text-xs text-muted-foreground">{index + 1}</span>
                      <span className="min-w-0 break-words">
                        {book.title}
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {book.quantity} unidades · {formatMoney(book.cents)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
                {!data.topBooks.length ? (
                  <p className="py-3 text-sm text-muted-foreground">Sin publicaciones en este período.</p>
                ) : null}
                <div className="mt-5 border-t border-border pt-4">
                  <h3 className="text-sm font-semibold">Cómo leer los importes</h3>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    Cancelados: {period.cancelled} (
                    {period.count ? Math.round((period.cancelled / period.count) * 100) : 0}%). El importe verificado
                    excluye cancelaciones. El reporte no mide conciliación bancaria ni devoluciones.
                  </p>
                </div>
              </aside>
            </div>
          </>
        ) : tab === "atencion" ? (
          <div className="workspace-panel-grid">
            <div className="min-w-0 space-y-6">
              <section aria-labelledby="report-times">
                <h2 id="report-times" className="mb-3 text-base font-semibold">
                  Tiempos de atención
                </h2>
                <Metrics
                  label="Medianas de atención"
                  values={[
                    { title: "Primera asignación", metric: times.assignment },
                    { title: "Hasta despacho", metric: times.dispatch },
                    { title: "Hasta entrega", metric: times.delivery },
                    { title: "Emisión de documentos", metric: times.emission },
                  ].map(({ title, metric }) => ({
                    title,
                    value: duration(metric),
                    detail: `Mediana · ${metric.sample} ${title === "Emisión de documentos" ? "sellos" : "pedidos"}`,
                  }))}
                />
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  Incluye la espera del comprador. La emisión se mide desde que se verifica el pago del sello.
                </p>
              </section>
              <section aria-labelledby="report-managers">
                <h2 id="report-managers" className="text-base font-semibold">
                  Atención por gestor
                </h2>
                <p className="mb-3 mt-1 text-xs leading-5 text-muted-foreground">
                  Registros y entregas del período. Abiertos muestra la situación actual.
                </p>
                <div className="overflow-x-auto rounded-md border border-border">
                  <SortableTable className="w-full min-w-[420px] text-left text-xs">
                    <caption className="sr-only">Distribución de pedidos por responsable</caption>
                    <thead>
                      <tr>
                        <th className="px-3">Gestor</th>
                        {["Registrados", "Entregados", "Abiertos ahora"].map((label) => (
                          <th key={label} className="px-3 text-right">
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data.managers.map((manager) => (
                        <tr key={manager.id ?? "unassigned"}>
                          <th scope="row" className="px-3 font-medium">
                            {manager.name}
                          </th>
                          <td className="px-3 text-right">{manager.count}</td>
                          <td className="px-3 text-right">{manager.delivered}</td>
                          <td className="px-3 text-right">{manager.open}</td>
                        </tr>
                      ))}
                    </tbody>
                  </SortableTable>
                  {!data.managers.length ? (
                    <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                      Sin pedidos para los filtros seleccionados.
                    </p>
                  ) : null}
                </div>
                <p className="mt-3 text-xs leading-5 text-muted-foreground">
                  Emisiones del período por sello: {data.issuances.completed} confirmadas y {data.issuances.pending}{" "}
                  pendientes.
                </p>
              </section>
            </div>
            <aside aria-labelledby="report-current" className="workspace-context">
              <h2 id="report-current" className="text-base font-semibold">
                Situación actual
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Pedidos abiertos del sello y gestor seleccionados, sin límite de fechas.
              </p>
              <dl className="mt-3 divide-y divide-border border-y border-border">
                {[
                  ...states,
                  { title: "Sin asignar", value: live.unassigned },
                  { title: "Emisiones pendientes por sello", value: live.issuancePending },
                ].map(({ title, value }) => (
                  <div key={title} className="flex justify-between gap-3 py-2.5 text-sm">
                    <dt>{title}</dt>
                    <dd className="shrink-0 font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Las emisiones pendientes incluyen pedidos entregados.
              </p>
              <Link
                href="/admin/pedidos"
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
              >
                Abrir pedidos <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </aside>
          </div>
        ) : (
          <div className="workspace-panel-grid">
            <section aria-labelledby="report-stock">
              <h2 id="report-stock" className="text-base font-semibold">
                Publicaciones por reponer
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Catálogo activo del sello seleccionado, con 5 unidades o menos.
              </p>
              <ul className="mt-4 divide-y divide-border border-y border-border">
                {stock.alerts.map((book) => (
                  <li key={book.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                    <span className="min-w-0 break-words">{book.title}</span>
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium ${book.stock === 0 ? "bg-destructive/10 text-destructive" : "bg-amber-50 text-amber-900"}`}
                    >
                      {book.stock === 0 ? "Agotado" : `${book.stock} disponibles`}
                    </span>
                  </li>
                ))}
              </ul>
              {!stock.alerts.length ? (
                <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                  <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                  {stock.titles ? "Sin títulos que requieran reposición." : "Aún no hay publicaciones activas."}
                </p>
              ) : null}
            </section>
            <aside aria-labelledby="report-stock-context" className="workspace-context">
              <h2 id="report-stock-context" className="text-base font-semibold">
                Stock actual
              </h2>
              <dl className="mt-3 divide-y divide-border border-y border-border">
                {[
                  { title: "Títulos activos", value: stock.titles },
                  { title: "Unidades disponibles", value: stock.units },
                  { title: "Títulos agotados", value: stock.exhausted },
                  { title: "Títulos con stock bajo", value: stock.low },
                ].map(({ title, value }) => (
                  <div key={title} className="flex justify-between gap-3 py-2.5 text-sm">
                    <dt>{title}</dt>
                    <dd className="font-semibold tabular-nums">{number.format(value)}</dd>
                  </div>
                ))}
              </dl>
              <Link
                href="/admin/inventario"
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
              >
                Gestionar inventario <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
}
