"use client";
import { PublicationScopeField } from "./publication-scope-field";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { SortableTable } from "@/components/workspace/sortable-table";
import { useState, useTransition } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { notifyAction } from "@/components/feedback/notify-action";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/form-fields";
import { promotionSchema, peruInputDate, peruIsoDate, type PromotionRow } from "@/modules/discounts/domain/validation";
import { savePromotionAction, deletePromotionAction } from "@/app/admin/promociones/actions";
const dates = new Intl.DateTimeFormat("es-PE", { dateStyle: "short", timeStyle: "short", timeZone: "America/Lima" });
type Book = { id: string; title: string; code: string; imprint: "universidad" | "instituto" };
const empty = {
  name: "",
  communityPercent: "",
  publicPercent: "",
  startsAt: "",
  endsAt: "",
  scope: "selected" as "all" | "selected",
  bookIds: [] as string[],
  status: "INACTIVO" as "ACTIVO" | "INACTIVO",
};
export function PromotionsPanel({ rows, catalog, at }: { rows: PromotionRow[]; catalog: Book[]; at: number }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PromotionRow | null>(null);
  const [form, setForm] = useState(empty);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<PromotionRow | null>(null);
  const [pending, startTransition] = useTransition();
  function edit(row?: PromotionRow) {
    setEditing(row ?? null);
    setForm(
      row
        ? {
            name: row.name,
            communityPercent: String(row.communityPercent),
            publicPercent: String(row.publicPercent),
            startsAt: peruInputDate(row.startsAt),
            endsAt: peruInputDate(row.endsAt),
            scope: row.scope,
            bookIds: row.bookIds,
            status: row.status,
          }
        : empty,
    );
    setError("");
    setQuery("");
    setOpen(true);
  }
  function save() {
    const parsed = promotionSchema.safeParse({
      ...form,
      communityPercent: form.communityPercent || 0,
      publicPercent: form.publicPercent || 0,
      startsAt: peruIsoDate(form.startsAt),
      endsAt: peruIsoDate(form.endsAt),
      ...(editing ? { id: editing.id, version: editing.version } : {}),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    startTransition(async () => {
      try {
        const result = await notifyAction(() => savePromotionAction(parsed.data), {
          loading: { title: "Guardando campaña", description: "Actualizamos la configuración del descuento." },
          success: {
            title: editing ? "Campaña actualizada" : "Campaña creada",
            description: "Los porcentajes, fechas y publicaciones participantes quedaron guardados.",
          },
          error: {
            title: "No se pudo guardar la campaña",
            description: "Conserva los datos del formulario y vuelve a intentarlo.",
          },
        });
        if (result.success) {
          setOpen(false);
        } else setError(result.message);
      } catch {
        setError("No pudimos guardar la campaña.");
      }
    });
  }
  return (
    <div className="mt-5">
      <div className="workspace-table-toolbar">
        <div>
          <h2 className="text-base font-semibold">Campañas registradas</h2>
          <p className="mt-1 text-xs text-muted-foreground">{rows.length} campañas</p>
        </div>
        <Button onClick={() => edit()} className="h-10">
          <Plus className="size-4" />
          Nueva campaña
        </Button>
      </div>
      <div className="mt-3 overflow-x-auto rounded-md border border-border">
        <SortableTable className="w-full min-w-[760px] text-left text-xs">
          <thead className="bg-muted/30 text-muted-foreground">
            <tr>
              {[
                "Campaña",
                "Comunidad Continental",
                "Público general",
                "Publicaciones",
                "Vigencia · Perú",
                "Estado",
                "Acciones",
              ].map((text) => (
                <th key={text} className="px-4 py-3 font-medium">
                  {text}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="px-4 py-4 font-semibold">{row.name}</td>
                <td className="px-4 py-4">{row.communityPercent ? `${row.communityPercent}%` : "Sin descuento"}</td>
                <td className="px-4 py-4">{row.publicPercent ? `${row.publicPercent}%` : "Sin descuento"}</td>
                <td className="px-4 py-4">
                  {row.scope === "all" ? "Todo el catálogo" : `${row.bookIds.length} títulos`}
                </td>
                <td className="px-4 py-4 text-muted-foreground">
                  {dates.format(new Date(row.startsAt))}
                  <br />
                  {dates.format(new Date(row.endsAt))}
                </td>
                <td className="px-4 py-4">
                  <span className="rounded border border-primary/10 bg-secondary px-2 py-0.5 font-medium text-primary">
                    {row.status === "INACTIVO"
                      ? "Inactiva"
                      : Date.parse(row.startsAt) > at
                        ? "Programada"
                        : Date.parse(row.endsAt) <= at
                          ? "Finalizada"
                          : "Vigente"}
                  </span>
                </td>
                <td className="px-4 py-4">
                  <div className="flex gap-2">
                    <Button variant="outline" size="icon" aria-label={`Editar ${row.name}`} onClick={() => edit(row)}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Eliminar ${row.name}`}
                      onClick={() => {
                        setConfirm(row);
                        setError("");
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </SortableTable>
        {!rows.length ? (
          <p className="p-10 text-center text-sm text-muted-foreground">Aún no hay campañas registradas.</p>
        ) : null}
      </div>
      <Dialog.Root
        open={open}
        onOpenChange={(value, details) => {
          if (pending) {
            details.cancel();
            return;
          }
          setOpen(value);
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="workspace-dialog-backdrop fixed inset-0 z-40 bg-black/30" />
          <Dialog.Popup className="workspace-editor-drawer">
            <header className="workspace-editor-heading">
              <div>
                <Dialog.Title className="text-lg font-semibold">
                  {editing ? "Editar campaña" : "Nueva campaña"}
                </Dialog.Title>
                <Dialog.Description className="mt-2 text-xs leading-6 text-muted-foreground">
                  Descuentos del 1 al 99%. Usa 0 para el público que no participa. El envío conserva su costo.
                </Dialog.Description>
              </div>
              <Dialog.Close
                render={<Button variant="ghost" size="icon" disabled={pending} aria-label="Cerrar editor" />}
              >
                <X aria-hidden="true" />
              </Dialog.Close>
            </header>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                save();
              }}
              noValidate
              className="space-y-4 p-4 sm:p-5"
            >
              <fieldset disabled={pending} className="space-y-4">
                <Field
                  id="promotion-name"
                  label="Nombre de la campaña"
                  placeholder="Ej. Campaña de verano"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  maxLength={120}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    id="promotion-community"
                    label="Comunidad Continental (%)"
                    placeholder="0"
                    type="number"
                    min={0}
                    max={99}
                    value={form.communityPercent}
                    onChange={(event) => setForm({ ...form, communityPercent: event.target.value })}
                  />
                  <Field
                    id="promotion-public"
                    label="Público general (%)"
                    placeholder="0"
                    type="number"
                    min={0}
                    max={99}
                    value={form.publicPercent}
                    onChange={(event) => setForm({ ...form, publicPercent: event.target.value })}
                  />
                  <div className="sm:col-span-2">
                    <label htmlFor="promotions-period" className="mb-2 block text-xs font-medium">
                      Vigencia · hora de Perú
                    </label>
                    <DateRangePicker
                      id="promotions-period"
                      required
                      disabled={pending}
                      withTime
                      value={{ from: form.startsAt, to: form.endsAt }}
                      onValueChange={(range) => setForm({ ...form, startsAt: range.from, endsAt: range.to })}
                    />
                  </div>
                  <PublicationScopeField
                    id="promotion-scope"
                    value={form.scope}
                    onChange={(scope) => setForm({ ...form, scope })}
                  />
                  <SelectField
                    id="promotion-status"
                    label="Estado"
                    value={form.status}
                    onValueChange={(value) => setForm({ ...form, status: value as "ACTIVO" | "INACTIVO" })}
                  >
                    <option value="INACTIVO">Inactiva</option>
                    <option value="ACTIVO">Activa</option>
                  </SelectField>
                </div>
                {form.scope === "selected" ? (
                  <div>
                    <label htmlFor="promotion-books" className="mb-2 block text-xs font-medium">
                      Títulos participantes · {form.bookIds.length} seleccionados
                    </label>
                    <input
                      id="promotion-books"
                      placeholder="Buscar por título o código"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      className="h-10 w-full rounded-lg border border-input px-3 text-sm"
                    />
                    <div className="mt-3 max-h-56 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
                      {catalog
                        .filter((book) => `${book.title} ${book.code}`.toLowerCase().includes(query.toLowerCase()))
                        .map((book) => (
                          <label
                            key={book.id}
                            className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 text-xs hover:bg-muted/20"
                          >
                            <input
                              type="checkbox"
                              className="mt-1 accent-primary"
                              checked={form.bookIds.includes(book.id)}
                              onChange={(event) =>
                                setForm({
                                  ...form,
                                  bookIds: event.target.checked
                                    ? [...form.bookIds, book.id]
                                    : form.bookIds.filter((id) => id !== book.id),
                                })
                              }
                            />
                            <span className="leading-5">
                              <strong className="font-medium">{book.title}</strong>
                              <span className="block text-xs text-muted-foreground">
                                {book.code} · {book.imprint === "universidad" ? "Universidad" : "Instituto"}
                              </span>
                            </span>
                          </label>
                        ))}
                    </div>
                  </div>
                ) : null}
              </fieldset>
              {error ? (
                <p role="alert" className="text-xs text-destructive">
                  {error}
                </p>
              ) : null}
              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={pending}>
                  {pending ? "Guardando…" : "Guardar campaña"}
                </Button>
              </div>
            </form>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root
        open={Boolean(confirm)}
        onOpenChange={(value) => {
          if (!pending && !value) setConfirm(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/30" />
          <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100%_-_2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white p-6 shadow-xl">
            <Dialog.Title className="text-base font-semibold">Eliminar campaña</Dialog.Title>
            <Dialog.Description className="mt-3 text-sm">¿Eliminar «{confirm?.name}»?</Dialog.Description>
            {error ? (
              <p role="alert" className="mt-3 text-xs text-destructive">
                {error}
              </p>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" disabled={pending} onClick={() => setConfirm(null)}>
                Cancelar
              </Button>
              <Button
                variant="destructive"
                disabled={pending}
                onClick={() => {
                  if (confirm)
                    startTransition(async () => {
                      try {
                        const result = await notifyAction(
                          () => deletePromotionAction({ id: confirm!.id, version: confirm!.version }),
                          {
                            loading: {
                              title: "Eliminando campaña",
                              description: "Comprobamos si tiene compras asociadas.",
                            },
                            success: {
                              title: "Campaña eliminada",
                              description: "Se retiró el descuento de la configuración.",
                            },
                            error: {
                              title: "No se pudo eliminar la campaña",
                              description: "Actualiza los datos y revisa si tiene pedidos asociados.",
                            },
                          },
                        );
                        if (result.success) {
                          setConfirm(null);
                        } else setError(result.message);
                      } catch {
                        setError("No se pudo eliminar.");
                      }
                    });
                }}
              >
                Eliminar
              </Button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
