import type { Metadata } from "next";
import { MailTemplateGallery } from "@/components/settings/mail-template-gallery";
import { SettingsColumns, SettingsPage, SettingsSection } from "@/components/settings/settings-page";
import { TreasuryMailboxes } from "@/components/settings/treasury-settings";
import { withReadDatabase } from "@/db";
import { treasuryMailboxes } from "@/db/schema";
import { requirePageAccess } from "@/modules/access/application/session";
import { isMasterEmail } from "@/modules/access/domain/policy";
import { googleConfigured } from "@/shared/config/google";
import { getMailProvider } from "@/shared/config/mail";
import { isMailEndpointConfigured } from "@/shared/config/mail-endpoint";

export const metadata: Metadata = { title: "Correos" };

export default async function EmailSettingsPage() {
  const actor = await requirePageAccess();
  const canManage = isMasterEmail(actor.email);
  const mailboxes = await withReadDatabase((db) =>
    db
      .select({
        imprint: treasuryMailboxes.publisherImprint,
        email: treasuryMailboxes.email,
      })
      .from(treasuryMailboxes),
  );

  const activeProvider = getMailProvider();
  const endpointConfigured = isMailEndpointConfigured();
  const providers = [
    { name: "Gmail", configured: googleConfigured(), provider: "gmail" },
    { name: "Servicio institucional", configured: endpointConfigured, provider: "endpoint" },
  ];
  return (
    <SettingsPage
      title="Correos"
      description="Revisa el servicio de envío, las plantillas y los destinatarios de Tesorería."
    >
      {canManage ? (
        <MailTemplateGallery endpointConfigured={endpointConfigured} activeProvider={activeProvider} />
      ) : null}
      <div className={canManage ? "border-t border-border pt-6" : undefined}>
        <SettingsColumns
          context={
            <SettingsSection
              id="mail-providers"
              title="Servicios de envío"
              description="El proveedor activo envía los avisos generales. Tesorería recibe sus avisos por Gmail."
            >
              <ul className="mt-3 divide-y divide-border border-y border-border">
                {providers.map(({ name, configured, provider }) => (
                  <li key={provider} className="py-3">
                    <p className="text-sm font-medium">
                      {name}
                      {provider === activeProvider ? (
                        <span className="ml-2 inline-block rounded-sm bg-secondary px-1.5 py-0.5 text-xs text-primary">
                          Activo
                        </span>
                      ) : null}
                    </p>
                    <p className={`mt-0.5 text-xs ${configured ? "text-muted-foreground" : "text-amber-800"}`}>
                      {configured ? "Configurado" : "Configuración pendiente"}
                    </p>
                  </li>
                ))}
              </ul>
            </SettingsSection>
          }
        >
          <SettingsSection
            id="treasury-recipients"
            title="Buzones de Tesorería"
            description="Al verificar un pago se envían el voucher y los datos de emisión al buzón del sello correspondiente."
          >
            <TreasuryMailboxes canManage={canManage} mailboxes={mailboxes} />
          </SettingsSection>
        </SettingsColumns>
      </div>
    </SettingsPage>
  );
}
