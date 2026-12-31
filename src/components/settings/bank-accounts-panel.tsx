"use client";

import { formatCci } from "@/modules/settings/domain/bank-format";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { sileo } from "sileo";
import { notifyAction } from "@/components/feedback/notify-action";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/form-fields";
import { ImprintBadge } from "@/components/catalog/imprint-badge";
import { createBankAction, updateBankAction, deleteBankAction } from "@/app/admin/bank-actions";
import {
  bankFormSchema,
  emptyBank,
  type BankForm,
  type BankAdminRow,
  type BankResult,
} from "@/modules/settings/domain/banks";
import { SettingsColumns } from "./settings-page";

export function BankAccountsPanel({ rows, guides }: { rows: BankAdminRow[]; guides: ReactNode }) {
  const [form, setForm] = useState<BankForm>(emptyBank);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<BankResult | null>(null);
  const [pending, startTransition] = useTransition();
  function set<K extends keyof BankForm>(key: K, value: BankForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
    setMessage(null);
  }
  function report(result: BankResult) {
    setMessage(result);
    setErrors(result.fieldErrors ?? {});
  }
  function cancel() {
    setEditing(null);
    setForm(emptyBank);
    setErrors({});
    setMessage(null);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = bankFormSchema.safeParse(form);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        fields[String(issue.path[0])] ??= issue.message;
      });
      sileo.warning({
        title: "Revisa la cuenta",
        description: "Corrige los campos señalados antes de guardar los datos bancarios.",
      });
      report({ success: false, message: "Revisa los datos de la cuenta.", fieldErrors: fields });
      return;
    }
    startTransition(async () => {
      try {
        const result = await notifyAction(
          () => (editing ? updateBankAction({ ...parsed.data, id: editing }) : createBankAction(parsed.data)),
          {
            loading: { title: "Guardando cuenta", description: "Validamos los datos bancarios para los depósitos." },
            success: {
              title: editing ? "Cuenta actualizada" : "Cuenta añadida",
              description:
                "La configuración bancaria quedó guardada. Los pedidos anteriores conservan sus cuentas originales.",
            },
            error: {
              title: "No se pudo guardar la cuenta",
              description: "Revisa los datos bancarios y vuelve a intentarlo.",
            },
          },
        );
        if (result.success) {
          setEditing(null);
          setForm(emptyBank);
        }
        report(result);
      } catch {
        report({ success: false, message: "No se pudo guardar. Reintenta." });
      }
    });
  }
  const activeAccounts = rows.filter((row) => row.status === "ACTIVO").length;
  return (
    <SettingsColumns
      className="mt-4"
      context={
        <form id="bank-form" noValidate onSubmit={submit} className="min-w-0 scroll-mt-24">
          <h3 className="text-sm font-semibold">{editing ? "Editar cuenta" : "Añadir cuenta"}</h3>
          <p className="mt-2 text-xs leading-6 text-muted-foreground">
            Todas las cuentas están en soles. Solo se ofrecen las activas; puedes guardar datos pendientes como
            inactivos.
          </p>
          <fieldset disabled={pending} className="mt-5 space-y-4">
            <SelectField
              id="bank-imprint"
              label="Sello"
              value={form.publisherImprint}
              onValueChange={(value) => set("publisherImprint", value as BankForm["publisherImprint"])}
              error={errors.publisherImprint}
            >
              <option value="universidad">Universidad Continental</option>
              <option value="instituto">Instituto Continental</option>
            </SelectField>
            <Field
              id="bank-name"
              label="Banco"
              placeholder="Ej. BCP o BBVA"
              value={form.bank}
              onChange={(event) => set("bank", event.target.value)}
              maxLength={80}
              error={errors.bank}
              required
            />
            <Field
              id="bank-holder"
              label="Titular de la cuenta"
              placeholder="Razón social exacta del titular"
              value={form.holder}
              onChange={(event) => set("holder", event.target.value)}
              maxLength={200}
              error={errors.holder}
            />
            <Field
              id="bank-number"
              label="Número de cuenta"
              placeholder="Número proporcionado por el banco"
              value={form.account}
              onChange={(event) => set("account", event.target.value)}
              maxLength={40}
              error={errors.account}
              required
            />
            <Field
              id="bank-cci"
              label="CCI"
              placeholder="20 dígitos"
              value={form.cci}
              onChange={(event) => set("cci", event.target.value)}
              maxLength={30}
              error={errors.cci}
              hint="Formato de presentación: 000-000-000000000000-00."
            />
            <SelectField
              id="bank-status"
              label="Estado"
              value={form.status}
              onValueChange={(value) => set("status", value as BankForm["status"])}
              error={errors.status}
            >
              <option value="INACTIVO">Inactiva</option>
              <option value="ACTIVO">Activa</option>
            </SelectField>
            <Button type="submit" className="h-11 w-full" disabled={pending}>
              {pending ? "Guardando…" : editing ? "Guardar cambios" : "Crear cuenta"}
            </Button>
            {editing ? (
              <Button type="button" variant="ghost" disabled={pending} onClick={cancel}>
                Cancelar edición
              </Button>
            ) : null}
          </fieldset>
          {message ? (
            <p role={message.success ? "status" : "alert"} className="mt-4 text-xs leading-6">
              {message.message}
            </p>
          ) : null}
        </form>
      }
    >
      <div className="min-w-0 space-y-8">
        <section aria-labelledby="bank-account-list" className="min-w-0 divide-y divide-border border-y border-border">
          <header className="flex flex-wrap items-center justify-between gap-2 bg-muted px-3 py-3">
            <h3 id="bank-account-list" className="text-sm font-semibold">
              Cuentas registradas
            </h3>
            <span className="text-xs text-muted-foreground">
              {activeAccounts} de {rows.length} {activeAccounts === 1 ? "activa" : "activas"}
            </span>
          </header>
          {rows.length ? (
            rows.map((row) => (
              <div key={row.id} className="px-3 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <h4 className="text-sm font-semibold">{row.bank} · soles</h4>
                  <span
                    className={`rounded-sm px-2 py-0.5 text-xs font-medium ${row.status === "ACTIVO" ? "bg-emerald-50 text-emerald-800" : "bg-muted text-muted-foreground"}`}
                  >
                    {row.status === "ACTIVO" ? "Activa" : "Inactiva"}
                  </span>
                </div>
                <div className="mt-2">
                  <ImprintBadge imprint={row.publisherImprint} />
                </div>
                <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs leading-5">
                  <dt className="text-muted-foreground">Titular</dt>
                  <dd className="break-words">{row.holder || "Pendiente de completar"}</dd>
                  <dt className="text-muted-foreground">Cuenta</dt>
                  <dd className="break-all tabular-nums">{row.account}</dd>
                  <dt className="text-muted-foreground">CCI</dt>
                  <dd className="break-all tabular-nums">{formatCci(row.cci) || "Pendiente de completar"}</dd>
                </dl>
                {row.cci.length !== 20 || !row.holder ? (
                  <p className="mt-2 text-xs text-destructive">Completa titular y CCI válido antes de activar.</p>
                ) : null}
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="outline"
                    disabled={pending}
                    onClick={() => {
                      setEditing(row.id);
                      setForm({
                        publisherImprint: row.publisherImprint,
                        bank: row.bank,
                        holder: row.holder,
                        account: row.account,
                        cci: formatCci(row.cci),
                        currency: row.currency,
                        status: row.status,
                      });
                      setErrors({});
                      setMessage(null);
                      requestAnimationFrame(() => {
                        document.getElementById("bank-form")?.scrollIntoView({ block: "nearest", behavior: "instant" });
                        document.getElementById("bank-name")?.focus({ preventScroll: true });
                      });
                    }}
                  >
                    Editar
                  </Button>
                  <Button variant="ghost" disabled={pending} onClick={() => setConfirmDelete(row.id)}>
                    Eliminar
                  </Button>
                </div>
                {confirmDelete === row.id ? (
                  <div className="mt-3 rounded-sm border border-destructive/20 p-3">
                    <p className="text-xs leading-6">
                      ¿Eliminar esta cuenta? Los pedidos anteriores conservan sus datos.
                    </p>
                    <div className="mt-2 flex gap-2">
                      <Button
                        variant="destructive"
                        disabled={pending}
                        onClick={() =>
                          startTransition(async () => {
                            try {
                              const result = await notifyAction(() => deleteBankAction(row.id), {
                                loading: {
                                  title: "Eliminando cuenta",
                                  description: "Retiramos la cuenta de las opciones de pago futuras.",
                                },
                                success: {
                                  title: "Cuenta eliminada",
                                  description: "Los pedidos anteriores conservan los datos de pago que recibieron.",
                                },
                                error: {
                                  title: "No se pudo eliminar la cuenta",
                                  description: "Actualiza la configuración e inténtalo nuevamente.",
                                },
                              });
                              if (result.success) {
                                setConfirmDelete(null);
                                if (editing === row.id) cancel();
                              }
                              report(result);
                            } catch {
                              report({ success: false, message: "No se pudo eliminar la cuenta." });
                            }
                          })
                        }
                      >
                        Confirmar
                      </Button>
                      <Button variant="outline" disabled={pending} onClick={() => setConfirmDelete(null)}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ))
          ) : (
            <p className="p-5 text-sm text-muted-foreground">Añade las cuentas de ambos sellos.</p>
          )}
        </section>
        {guides}
      </div>
    </SettingsColumns>
  );
}
