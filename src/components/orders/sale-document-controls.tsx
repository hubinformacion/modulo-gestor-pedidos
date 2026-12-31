"use client";

import { useState, useTransition } from "react";
import { registerSaleNumberAction } from "@/app/admin/sale-document-actions";
import { notifyAction } from "@/components/feedback/notify-action";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/form-fields";
import { registerSaleNumberSchema } from "@/modules/orders/domain/sale-documents";

export function SaleNumberControls({
  id,
  version,
  current,
  invoice,
}: {
  id: string;
  version: string;
  current: string | null;
  invoice: boolean;
}) {
  const [number, setNumber] = useState("");
  const [reason, setReason] = useState("");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const correcting = current !== null;
  const label = invoice ? "factura" : "boleta";

  if (correcting && !editing)
    return (
      <Button type="button" variant="outline" className="mt-3 h-10" onClick={() => setEditing(true)}>
        Corregir número
      </Button>
    );

  return (
    <form
      className="mt-3 max-w-lg space-y-3"
      data-order-editing={editing || number || pending ? "true" : undefined}
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = registerSaleNumberSchema.safeParse({ id, version, number, ...(correcting ? { reason } : {}) });
        if (!parsed.success || (correcting && reason.trim().length < 5)) {
          setError(parsed.success ? "Indica el motivo de la corrección." : parsed.error.issues[0].message);
          return;
        }
        setError("");
        startTransition(async () => {
          try {
            const result = await notifyAction(() => registerSaleNumberAction(parsed.data), {
              loading: { title: "Registrando el número", description: `Guardamos la referencia de la ${label}.` },
              success: (outcome) => ({ title: "Número registrado", description: outcome.message }),
              error: {
                title: "No se pudo guardar el número",
                description: "Conserva la referencia y actualiza el pedido.",
              },
            });
            if (!result.success) setError(result.message);
            else {
              setEditing(false);
              setNumber("");
              setReason("");
            }
          } catch {
            setError("No pudimos confirmar el registro. Actualiza el pedido antes de reintentar.");
          }
        });
      }}
    >
      <Field
        id={`sale-number-${id}`}
        label={`Número de ${label}`}
        value={number}
        onChange={(event) => setNumber(event.target.value)}
        maxLength={40}
        placeholder={invoice ? "Ej. F001-1234" : "Ej. B001-1234"}
        autoComplete="off"
        autoCapitalize="characters"
        required
        disabled={pending}
      />
      {correcting ? (
        <div>
          <label htmlFor={`sale-reason-${id}`} className="mb-2 block text-xs font-medium">
            Motivo de la corrección
          </label>
          <textarea
            id={`sale-reason-${id}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            minLength={5}
            maxLength={500}
            required
            disabled={pending}
            className="min-h-20 w-full rounded-md border border-input p-3 text-sm"
          />
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs leading-5 text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-10" disabled={pending}>
          {pending ? "Guardando…" : correcting ? "Guardar corrección" : "Registrar número"}
        </Button>
        {correcting ? (
          <Button
            type="button"
            variant="outline"
            className="h-10"
            disabled={pending}
            onClick={() => {
              setEditing(false);
              setNumber("");
              setReason("");
              setError("");
            }}
          >
            Cancelar
          </Button>
        ) : null}
      </div>
    </form>
  );
}
