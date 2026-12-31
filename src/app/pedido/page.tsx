import { getDeliveryRates } from "@/modules/settings/data/delivery-rates";
import { pricingClock } from "@/modules/discounts/data/catalog";
import type { Metadata } from "next";
import { OrderWizard } from "@/components/orders/purchase/wizard";
import { getActiveCampuses } from "@/modules/settings/data/campuses-catalog";
import { paymentSetupReady } from "@/modules/settings/application/payment-config";
import { getPublicCatalog } from "@/modules/catalog/data/catalog";

export const metadata: Metadata = { title: "Nuevo pedido" };
export const runtime = "nodejs";
export const maxDuration = 180;
export const dynamic = "force-dynamic";

export default async function OrderPage() {
  const [catalog, campuses, ready, at, rates] = await Promise.all([
    getPublicCatalog(),
    getActiveCampuses(),
    paymentSetupReady(),
    pricingClock(),
    getDeliveryRates(),
  ]);
  return (
    <main id="contenido" className="public-order-surface mx-auto w-full max-w-[88rem] px-4 py-6 sm:px-8 sm:py-8">
      <header className="mb-5 border-b border-border pb-5 text-center sm:mb-6 sm:pb-6 [html[data-fec-embedded=true]_&]:sr-only">
        <h1 className="page-heading">Pedido de publicaciones</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground [html[data-fec-embedded=true]_&]:hidden">
          Selecciona tus títulos y elige dónde recibirlos.
        </p>
      </header>
      <OrderWizard
        initialDeliveryRates={rates}
        initialPricingAt={at}
        catalog={catalog}
        campuses={campuses}
        submissionEnabled={ready}
      />
    </main>
  );
}
