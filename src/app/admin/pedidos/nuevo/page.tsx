import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ComplimentaryOrderForm } from "@/components/orders/admin/complimentary-order-form";
import { buttonVariants } from "@/components/ui/button";
import { WorkspacePageHeading } from "@/components/workspace/page-heading";
import { requirePageAccess } from "@/modules/access/application/session";
import { canAttendOrders } from "@/modules/access/domain/policy";
import { getComplimentaryCatalog } from "@/modules/catalog/data/catalog";
import { getActiveCampuses } from "@/modules/settings/data/campuses-catalog";
import { createComplimentaryOrderAction } from "./actions";

export const metadata: Metadata = { title: "Pedido gratuito" };
export const runtime = "nodejs";
export const maxDuration = 180;
export const dynamic = "force-dynamic";

export default async function ComplimentaryOrderPage() {
  const actor = await requirePageAccess();
  if (!canAttendOrders(actor)) redirect("/admin/pedidos");
  const [catalog, campuses] = await Promise.all([getComplimentaryCatalog(), getActiveCampuses()]);
  return (
    <div className="min-w-0 space-y-6">
      <WorkspacePageHeading
        title="Pedido gratuito"
        description="Registra las publicaciones y el destino de la distribución. Al guardar, se solicita el comprobante a Tesorería."
        actions={
          <Link href="/admin/pedidos" className={buttonVariants({ variant: "outline", className: "min-h-11" })}>
            <ArrowLeft aria-hidden="true" />
            Volver a pedidos
          </Link>
        }
      />
      <ComplimentaryOrderForm catalog={catalog} campuses={campuses} createOrder={createComplimentaryOrderAction} />
    </div>
  );
}
