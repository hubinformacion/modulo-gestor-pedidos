"use client";

import { lazy, Suspense, useRef, useState, useTransition } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { createComplimentaryOrderAction, loadComplimentaryOrderFormAction } from "@/app/admin/pedidos/complimentary-actions";

const ComplimentaryOrderForm = lazy(() => import("./complimentary-order-form").then((module) => ({ default: module.ComplimentaryOrderForm })));

function LoadingForm() {
  return <p role="status" className="p-5 text-sm text-muted-foreground">Cargando formulario…</p>;
}

export function ComplimentaryOrderDrawer({ loadForm, createOrder }: {
  loadForm: typeof loadComplimentaryOrderFormAction;
  createOrder: typeof createComplimentaryOrderAction;
}) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Awaited<ReturnType<typeof loadForm>> | null>(null);
  const [loading, startLoading] = useTransition();
  const [sending, setSending] = useState(false);
  const submitting = useRef(false);

  function load() {
    setData(null);
    startLoading(async () => {
      try {
        setData(await loadForm());
      } catch {
        setData({ success: false, message: "No pudimos cargar el formulario. Intenta nuevamente." });
      }
    });
  }

  return (
    <Dialog.Root open={open} disablePointerDismissal onOpenChange={(value, details) => {
      if (submitting.current) {
        details.cancel();
        return;
      }
      if (value && !loading) load();
      setOpen(value);
    }}>
      <Dialog.Trigger render={<Button className="min-h-11 px-3 sm:min-h-9" />}>
        <Plus aria-hidden="true" />Pedido gratuito
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="workspace-dialog-backdrop fixed inset-0 z-40 bg-black/30" />
        <Dialog.Popup className="workspace-editor-drawer" data-order-editing={open ? "true" : undefined}>
          <header className="workspace-editor-heading">
            <div>
              <Dialog.Title className="text-lg font-semibold">Pedido gratuito</Dialog.Title>
              <Dialog.Description className="mt-1 text-xs leading-5 text-muted-foreground">
                Registra una distribución gratuita y solicita a Tesorería la emisión del comprobante.
              </Dialog.Description>
            </div>
            <Dialog.Close render={<Button variant="ghost" size="icon" className="size-11 shrink-0 sm:size-9" disabled={sending} aria-label="Cerrar pedido gratuito" />}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </header>
          {data === null || loading ? <LoadingForm /> : data.success ? (
            <Suspense fallback={<LoadingForm />}>
              <ComplimentaryOrderForm catalog={data.catalog} campuses={data.campuses} createOrder={createOrder} onSubmittingChange={(value) => {
                submitting.current = value;
                setSending(value);
              }} />
            </Suspense>
          ) : (
            <div className="space-y-4 p-5">
              <p role="alert" className="text-sm text-destructive">{data.message}</p>
              <Button type="button" variant="outline" className="h-11" onClick={load}>Volver a intentar</Button>
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
