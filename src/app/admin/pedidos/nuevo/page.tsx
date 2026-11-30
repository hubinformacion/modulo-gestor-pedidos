import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OrderWizard } from "@/components/orders/purchase/wizard";
import { WorkspacePageHeading } from "@/components/workspace/page-heading";
import { requirePageAccess } from "@/modules/access/application/session";
import { canAttendOrders } from "@/modules/access/domain/policy";
import { getComplimentaryCatalog } from "@/modules/catalog/data/catalog";
import { complimentaryDeliveryRates } from "@/modules/orders/domain/pricing";
import { getActiveCampuses } from "@/modules/settings/data/campuses-catalog";
import { createComplimentaryOrderAction } from "./actions";

export const metadata: Metadata = { title: "Nuevo pedido sin costo" };
export const runtime = "nodejs";
export const maxDuration = 180;
export const dynamic = "force-dynamic";

export default async function ComplimentaryOrderPage() {
  const actor = await requirePageAccess();
  if (!canAttendOrders(actor)) redirect("/admin/pedidos");
  const [catalog, campuses] = await Promise.all([getComplimentaryCatalog(), getActiveCampuses()]);
  return (
    <div className="public-order-surface min-w-0 space-y-5">
      <WorkspacePageHeading title="Nuevo pedido sin costo" description="Registra los datos del comprador y las publicaciones para solicitar la emisión a Tesorería e iniciar la distribución." />
      <OrderWizard catalog={catalog} campuses={campuses} initialDeliveryRates={complimentaryDeliveryRates}
        initialPricingAt={0} submissionEnabled complimentaryAction={createComplimentaryOrderAction} />
    </div>
  );
}
