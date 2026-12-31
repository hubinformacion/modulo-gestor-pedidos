import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SettingsPage } from "@/components/settings/settings-page";
import { SystemDiagrams } from "@/components/settings/system-diagrams";
import { requirePageAccess } from "@/modules/access/application/session";
import { isMasterEmail } from "@/modules/access/domain/policy";

export const metadata: Metadata = { title: "Arquitectura y flujos" };

export default async function SystemArchitecturePage() {
  const actor = await requirePageAccess();
  if (!isMasterEmail(actor.email)) notFound();

  return (
    <SettingsPage
      title="Arquitectura y flujos"
      description="Consulta cómo se conectan el portal, el Gestor y sus integraciones, y quién interviene desde el registro hasta la entrega."
    >
      <SystemDiagrams />
    </SettingsPage>
  );
}
