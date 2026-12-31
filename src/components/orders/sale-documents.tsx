import "server-only";

import type { adminSaleDocuments } from "@/modules/orders/data/sale-documents";
import { previousSaleDocuments } from "@/modules/orders/domain/sale-document-history";
import { saleIssuanceLabels } from "@/modules/orders/domain/sale-documents";
import { SaleNumberControls } from "./sale-document-controls";

type SaleDocuments = Awaited<ReturnType<typeof adminSaleDocuments>>;
const dates = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" });

export function AdminSaleDocument({
  issuance,
  documents,
  confirmedIds,
  canEdit,
  invoice,
}: {
  issuance: SaleDocuments["issuances"][number];
  documents: SaleDocuments["documents"];
  confirmedIds: SaleDocuments["confirmedIds"];
  canEdit: boolean;
  invoice: boolean;
}) {
  const files = documents.filter((file) => file.issuanceId === issuance.id);
  const issuedIds = [issuance.finalizedDocumentId, issuance.finalizedXmlDocumentId];
  const draftIds = [issuance.draftDocumentId, issuance.draftXmlDocumentId];
  const history = [
    ...files.filter((file) => issuedIds.includes(file.id) || draftIds.includes(file.id)),
    ...previousSaleDocuments(files, issuance.cycle, [...issuedIds, ...draftIds], confirmedIds, issuedIds),
  ].filter((file) => file.driveViewUrl !== null);
  const version = issuance.updatedAt.toISOString();

  return (
    <div className="min-w-0 space-y-2">
      {issuance.documentNumber ? (
        <div>
          <p className="wrap-anywhere font-mono text-sm font-semibold tracking-wide">{issuance.documentNumber}</p>
          {issuance.finalizedAt ? (
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Registrado el {dates.format(issuance.finalizedAt)} · {issuance.finalizedBy}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-xs leading-5 text-muted-foreground">{saleIssuanceLabels[issuance.status]}</p>
      )}
      {issuance.status === "DEVUELTA" && issuance.returnReason ? (
        <p className="wrap-anywhere text-xs leading-5 text-amber-900">{issuance.returnReason}</p>
      ) : null}
      {canEdit && issuance.status !== "ANULADA" ? (
        <SaleNumberControls
          key={version}
          id={issuance.id}
          version={version}
          current={issuance.documentNumber}
          invoice={invoice}
        />
      ) : !issuance.documentNumber && issuance.status !== "ANULADA" ? (
        <p className="text-xs leading-5 text-muted-foreground">El gestor responsable registra el número.</p>
      ) : null}
      {history.length ? (
        <details className="border-t border-border pt-1">
          <summary className="cursor-pointer py-2 text-xs font-medium text-muted-foreground">
            Archivos anteriores
          </summary>
          <ul className="space-y-2">
            {history.map((file) => (
              <li key={file.id}>
                <a
                  href={file.driveViewUrl!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="wrap-anywhere text-xs text-primary underline underline-offset-4"
                >
                  {file.fileName}
                </a>
                {draftIds.includes(file.id) ? (
                  <span className="text-xs text-muted-foreground"> · Borrador anterior</span>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
