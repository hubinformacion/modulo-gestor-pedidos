import "server-only";

import { ReceiptText } from "lucide-react";
import { ImprintBadge } from "@/components/catalog/imprint-badge";
import { AttachmentPreview } from "@/components/orders/management/attachment-preview";
import { DetailCardHeading } from "@/components/workspace/detail-card-heading";
import type { AuthorizedActor } from "@/modules/access/domain/policy";
import { adminSaleDocuments } from "@/modules/orders/data/sale-documents";
import { previousSaleDocuments } from "@/modules/orders/domain/sale-document-history";
import { saleIssuanceLabels } from "@/modules/orders/domain/sale-documents";
import { SaleNumberControls } from "./sale-document-controls";

const dates = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" });

export async function AdminSaleDocuments({ orderId, actor, invoice }: { orderId: string; actor: AuthorizedActor; invoice: boolean }) {
  const { issuances, documents, confirmedIds, canEdit } = await adminSaleDocuments(orderId, actor);
  return (
    <section className="min-w-0 border-t border-border pt-4">
      <DetailCardHeading icon={ReceiptText} title="Comprobantes de venta" aside={<span className="rounded bg-secondary px-2 py-1 text-xs font-semibold text-primary">{invoice ? "Factura" : "Boleta"}</span>} />
      {issuances.length ? <>
        <p className="mb-3 text-xs leading-5 text-muted-foreground">
          Registra el número que confirme Tesorería. El comprador recibirá un aviso cuando estén registrados todos los comprobantes de su pedido.
        </p>
        <div className="divide-y divide-border">
          {issuances.map((issuance) => {
            const files = documents.filter((file) => file.issuanceId === issuance.id);
            const issuedIds = [issuance.finalizedDocumentId, issuance.finalizedXmlDocumentId];
            const draftIds = [issuance.draftDocumentId, issuance.draftXmlDocumentId];
            const history = [
              ...files.filter((file) => issuedIds.includes(file.id) || draftIds.includes(file.id)),
              ...previousSaleDocuments(files, issuance.cycle, [...issuedIds, ...draftIds], confirmedIds, issuedIds),
            ].filter((file) => file.driveViewUrl !== null);
            const version = issuance.updatedAt.toISOString();
            return (
              <div key={issuance.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ImprintBadge imprint={issuance.publisherImprint} />
                  <span className="text-xs font-semibold text-muted-foreground">{saleIssuanceLabels[issuance.status]}</span>
                </div>
                {issuance.documentNumber ? <>
                  <p className="mt-2 font-mono text-sm font-semibold tracking-wide">{issuance.documentNumber}</p>
                  {issuance.finalizedAt ? <p className="mt-1 text-xs text-muted-foreground">Registrado el {dates.format(issuance.finalizedAt)} · {issuance.finalizedBy}</p> : null}
                </> : null}
                {issuance.status === "DEVUELTA" && issuance.returnReason ? <p className="mt-2 break-words text-xs leading-5 text-amber-900">{issuance.returnReason}</p> : null}
                {canEdit && issuance.status !== "ANULADA" ? (
                  <SaleNumberControls key={version} id={issuance.id} version={version} current={issuance.documentNumber} invoice={invoice} />
                ) : !issuance.documentNumber && issuance.status !== "ANULADA" ? (
                  <p className="mt-2 text-xs text-muted-foreground">El gestor responsable registra el número.</p>
                ) : null}
                {history.length ? (
                  <details className="mt-3 border-t border-border pt-2">
                    <summary className="text-xs font-medium text-muted-foreground">Archivos anteriores</summary>
                    <ul className="mt-2 space-y-2">
                      {history.map((file) => <li key={file.id}>
                        <a href={file.driveViewUrl!} target="_blank" rel="noopener noreferrer" className="break-words text-xs text-primary underline underline-offset-4">{file.fileName}</a>
                        {draftIds.includes(file.id) ? <span className="text-xs text-muted-foreground"> · Borrador anterior</span> : null}
                        <AttachmentPreview kind="documento" orderId={orderId} fileId={file.id} name={file.fileName} mimeType={file.mimeType} />
                      </li>)}
                    </ul>
                  </details>
                ) : null}
              </div>
            );
          })}
        </div>
      </> : <p className="text-xs text-muted-foreground">El registro se habilita al verificar el pago del sello.</p>}
    </section>
  );
}
