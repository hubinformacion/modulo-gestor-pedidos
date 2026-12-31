"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Eye, X } from "lucide-react";
import { StoredAttachmentPreview } from "@/components/orders/stored-attachment-preview";
import { Button } from "@/components/ui/button";

export function AttachmentPreviewDialog({ url, name }: { url: string; name: string }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger
        aria-label={`Previsualizar ${name}`}
        render={<Button variant="outline" className="min-h-11 text-xs sm:min-h-9" />}
      >
        <Eye aria-hidden="true" /> Vista previa
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="workspace-dialog-backdrop fixed inset-0 z-40 bg-black/30" />
        <Dialog.Popup className="workspace-dialog-popup fixed left-1/2 top-1/2 z-50 grid max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-md border border-border bg-background shadow-lg">
          <header className="flex min-w-0 items-center justify-between gap-4 border-b border-border p-4">
            <Dialog.Title className="min-w-0 break-all text-sm font-semibold">{name}</Dialog.Title>
            <Dialog.Close
              aria-label="Cerrar vista previa"
              render={<Button variant="outline" size="icon" className="size-11 sm:size-9" />}
            >
              <X aria-hidden="true" />
            </Dialog.Close>
          </header>
          <div className="overflow-y-auto overscroll-contain p-4">
            <StoredAttachmentPreview url={url} name={name} />
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
