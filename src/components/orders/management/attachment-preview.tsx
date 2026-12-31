import { AttachmentPreviewDialog } from "./attachment-preview-dialog";
import { StoredAttachmentPreview } from "@/components/orders/stored-attachment-preview";

export function AttachmentPreview({
  orderId,
  fileId,
  name,
  kind,
  mimeType,
}: {
  orderId: string;
  fileId: string;
  name: string;
  kind: "comprobante" | "evidencia";
  mimeType?: string | null;
}) {
  if (kind !== "evidencia" && mimeType !== "application/pdf" && mimeType !== "image/jpeg" && mimeType !== "image/png")
    return null;
  const url = `/admin/pedidos/${orderId}/vista-previa/${kind}/${fileId}`;
  if (kind === "comprobante") return <AttachmentPreviewDialog url={url} name={name} />;
  return <StoredAttachmentPreview url={url} name={name} />;
}
