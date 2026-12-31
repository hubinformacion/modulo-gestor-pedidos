"use client";
import { PublicationScopeField } from "./publication-scope-field";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { SortableTable } from "@/components/workspace/sortable-table";
import { useState, useTransition } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Pencil, Plus, Trash2, WandSparkles, X } from "lucide-react";
import { notifyAction } from "@/components/feedback/notify-action";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/form-fields";
import { couponSchema, peruInputDate, peruIsoDate, type CouponRow } from "@/modules/discounts/domain/validation";
import { saveCouponAction, deleteCouponAction } from "@/app/admin/cupones/actions";
const dates = new Intl.DateTimeFormat("es-PE", { dateStyle: "short", timeZone: "America/Lima" });
const empty = {
  scope: "all" as CouponRow["scope"],
  bookIds: [] as string[],
  code: "",
  percent: "",
  audience: "all" as CouponRow["audience"],
  unlimited: true,
  maxUses: "",
  startsAt: "",
  endsAt: "",
  status: "INACTIVO" as CouponRow["status"],
};
function generateCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(bytes, (byte) => alphabet[byte % 32]).join("");
}
export function CouponsPanel({
  rows,
  at,
  titles,
}: {
  rows: CouponRow[];
  at: number;
  titles: { id: string; title: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CouponRow | null>(null);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<CouponRow | null>(null);
  const [pending, startTransition] = useTransition();
  function edit(row?: CouponRow) {
    setEditing(row ?? null);
    setForm(
      row
        ? {
            scope: row.scope,
            bookIds: row.bookIds,
            code: row.code,
            percent: String(row.percent),
            audience: row.audience,
            unlimited: row.maxUses === null,
            maxUses: row.maxUses === null ? "" : String(row.maxUses),
            startsAt: row.startsAt ? peruInputDate(row.startsAt) : "",
            endsAt: row.endsAt ? peruInputDate(row.endsAt) : "",
            status: row.status,
          }
        : empty,
    );
    setError("");
    setOpen(true);
  }
  function save() {
    const parsed = couponSchema.safeParse({
      scope: form.scope,
      bookIds: form.bookIds,
      code: form.code,
      percent: form.percent,
      audience: form.audience,
      maxUses: form.unlimited ? null : Number(form.maxUses),
      startsAt: form.startsAt ? peruIsoDate(form.startsAt) : null,
      endsAt: form.endsAt ? peruIsoDate(form.endsAt) : null,
      status: form.status,
      ...(editing ? { id: editing.id, version: editing.version } : {}),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    startTransition(async () => {
      try {
        const result = await notifyAction(() => saveCouponAction(parsed.data), {
          loading: { title: "Guardando cupón", description: "Actualizamos la configuración del descuento." },
          success: {
            title: editing ? "Cupón actualizado" : "Cupón creado",
            description: "El código, porcentaje, vigencia y límite de usos quedaron guardados.",
          },
          error: {
            title: "No se pudo guardar el cupón",
            description: "Conserva los datos del formulario y vuelve a intentarlo.",
          },
        });
        if (result.success) {
          setOpen(false);
        } else setError(result.message);
      } catch {
        setError("No pudimos guardar el cupón.");
      }
    });
  }
  return (
    <div className="mt-5">
      <div className="workspace-table-toolbar">
        <div>
          <h2 className="text-base font-semibold">Cupones registrados</h2>
          <p className="mt-1 text-xs text-muted-foreground">{rows.length} cupones</p>
        </div>
        <Button className="h-10" onClick={() => edit()}>
          <Plus className="size-4" />
          Nuevo cupón
        </Button>
      </div>
      <div className="mt-3 overflow-x-auto rounded-md border border-border">
        <SortableTable className="w-full min-w-[740px] text-left text-xs">
          <thead className="bg-muted/30 text-muted-foreground">
            <tr>
              {["Código", "Descuento", "Público", "Usos", "Vigencia · Perú", "Estado", "Acciones"].map((text) => (
                <th key={text} className="px-4 py-3 font-medium">
                  {text}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="px-4 py-4 font-mono font-semibold text-primary">{row.code}</td>
                <td className="px-4 py-4">
                  {row.percent}%
                  <p className="mt-1 text-xs text-muted-foreground">
                    {row.scope === "all" ? "Todo el catálogo" : `${row.bookIds.length} títulos`}
                  </p>
                </td>
                <td className="px-4 py-4">
                  {row.audience === "all"
                    ? "Todos"
                    : row.audience === "comunidad_continental"
                      ? "Comunidad Continental"
                      : "Público general"}
                </td>
                <td className="px-4 py-4 tabular-nums">
                  {row.usedCount} / {row.maxUses ?? "Ilimitado"}
                </td>
                <td className="px-4 py-4 text-muted-foreground">
                  {row.startsAt ? dates.format(new Date(row.startsAt)) : "Sin inicio definido"}
                  <br />
                  {row.endsAt ? dates.format(new Date(row.endsAt)) : "Sin vencimiento"}
                </td>
                <td className="px-4 py-4">
                  <span className="rounded border border-primary/10 bg-secondary px-2 py-0.5 font-semibold text-primary">
                    {row.status === "INACTIVO"
                      ? "Inactivo"
                      : row.startsAt && Date.parse(row.startsAt) > at
                        ? "Programado"
                        : row.endsAt && Date.parse(row.endsAt) <= at
                          ? "Vencido"
                          : row.maxUses !== null && row.usedCount >= row.maxUses
                            ? "Agotado"
                            : "Activo"}
                  </span>
                </td>
                <td className="px-4 py-4">
                  <div className="flex gap-2">
                    <Button variant="outline" size="icon" aria-label={`Editar ${row.code}`} onClick={() => edit(row)}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Eliminar ${row.code}`}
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
          <p className="p-10 text-center text-sm text-muted-foreground">Aún no hay cupones registrados.</p>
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
                  {editing ? "Editar cupón" : "Nuevo cupón"}
                </Dialog.Title>
                <Dialog.Description className="mt-2 text-xs leading-6 text-muted-foreground">
                  El cupón se aplica únicamente a publicaciones. No se combina con promociones.
                </Dialog.Description>
              </div>
              <Dialog.Close
                render={<Button variant="ghost" size="icon" disabled={pending} aria-label="Cerrar editor" />}
              >
                <X aria-hidden="true" />
              </Dialog.Close>
            </header>
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                save();
              }}
              className="space-y-4 p-4 sm:p-5"
            >
              <fieldset disabled={pending} className="space-y-4">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Field
                      id="coupon-code"
                      label="Código"
                      placeholder="Ej. CONTINENTAL10"
                      value={form.code}
                      maxLength={32}
                      onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    onClick={() => setForm({ ...form, code: generateCode() })}
                  >
                    <WandSparkles className="size-4" />
                    Generar
                  </Button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    id="coupon-percent"
                    label="Descuento (%)"
                    placeholder="1–99"
                    type="number"
                    min={1}
                    max={99}
                    value={form.percent}
                    onChange={(event) => setForm({ ...form, percent: event.target.value })}
                  />
                  <SelectField
                    id="coupon-audience"
                    label="Público"
                    value={form.audience}
                    onValueChange={(value) => setForm({ ...form, audience: value as CouponRow["audience"] })}
                  >
                    <option value="all">Todos</option>
                    <option value="comunidad_continental">Comunidad Continental</option>
                    <option value="publico_general">Público general</option>
                  </SelectField>
                  <div className="sm:col-span-2">
                    <label htmlFor="coupons-period" className="mb-2 block text-xs font-medium">
                      Vigencia (opcional) · hora de Perú
                    </label>
                    <DateRangePicker
                      id="coupons-period"
                      disabled={pending}
                      withTime
                      value={{ from: form.startsAt, to: form.endsAt }}
                      onValueChange={(range) => setForm({ ...form, startsAt: range.from, endsAt: range.to })}
                    />
                  </div>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    className="accent-primary"
                    checked={form.unlimited}
                    onChange={(event) => setForm({ ...form, unlimited: event.target.checked })}
                  />
                  Usos ilimitados
                </label>
                {!form.unlimited ? (
                  <Field
                    id="coupon-limit"
                    label="Cantidad máxima de usos"
                    placeholder="Ej. 10"
                    type="number"
                    min={1}
                    max={2147483647}
                    value={form.maxUses}
                    onChange={(event) => setForm({ ...form, maxUses: event.target.value })}
                  />
                ) : null}
                <PublicationScopeField
                  id="coupon-scope"
                  value={form.scope}
                  onChange={(scope) => setForm({ ...form, scope })}
                />
                {form.scope === "selected" ? (
                  <fieldset className="max-h-60 space-y-3 overflow-y-auto rounded-lg border border-border p-3">
                    <legend className="px-1 text-xs font-medium">Selecciona los títulos</legend>
                    {titles.map((book) => (
                      <label key={book.id} className="flex cursor-pointer items-start gap-2 text-xs leading-5">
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
                        {book.title}
                      </label>
                    ))}
                  </fieldset>
                ) : null}
                <SelectField
                  id="coupon-status"
                  label="Estado"
                  value={form.status}
                  onValueChange={(value) => setForm({ ...form, status: value as CouponRow["status"] })}
                >
                  <option value="INACTIVO">Inactivo</option>
                  <option value="ACTIVO">Activo</option>
                </SelectField>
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
                  {pending ? "Guardando…" : "Guardar cupón"}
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
            <Dialog.Title className="text-base font-semibold">Eliminar cupón</Dialog.Title>
            <Dialog.Description className="mt-3 text-sm">¿Eliminar «{confirm?.code}»?</Dialog.Description>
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
                          () => deleteCouponAction({ id: confirm!.id, version: confirm!.version }),
                          {
                            loading: {
                              title: "Eliminando cupón",
                              description: "Comprobamos si tiene compras asociadas.",
                            },
                            success: {
                              title: "Cupón eliminado",
                              description: "Se retiró el descuento de la configuración.",
                            },
                            error: {
                              title: "No se pudo eliminar el cupón",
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
