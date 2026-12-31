import type { Metadata } from "next";
import { desc } from "drizzle-orm";
import { ManagementAuditPanel } from "@/components/settings/management-audit";
import { SecuritySettings } from "@/components/settings/security-settings";
import { SettingsColumns, SettingsPage, SettingsSection } from "@/components/settings/settings-page";
import { withReadDatabase } from "@/db";
import { managementAudit, orderAdmissionPolicy } from "@/db/schema";
import { requirePageAccess } from "@/modules/access/application/session";
import { isMasterEmail } from "@/modules/access/domain/policy";
import { admissionPolicySchema } from "@/modules/orders/domain/admission-policy";

export const metadata: Metadata = { title: "Seguridad" };

export default async function SecuritySettingsPage() {
  const actor = await requirePageAccess();
  const canManage = isMasterEmail(actor.email);
  const [[policy], auditRows] = await withReadDatabase((db) =>
    Promise.all([
      db.select().from(orderAdmissionPolicy).limit(1),
      canManage
        ? db
            .select({
              id: managementAudit.id,
              actorEmail: managementAudit.actorEmail,
              event: managementAudit.event,
              resource: managementAudit.resource,
              target: managementAudit.target,
              createdAt: managementAudit.createdAt,
            })
            .from(managementAudit)
            .orderBy(desc(managementAudit.createdAt), desc(managementAudit.id))
            .limit(30)
        : Promise.resolve([]),
    ]),
  );
  if (!policy) throw new Error("ADMISSION_POLICY_NOT_INITIALIZED");
  const values = admissionPolicySchema.parse({
    emailQuarterHour: policy.emailQuarterHour,
    emailDay: policy.emailDay,
    ipQuarterHour: policy.ipQuarterHour,
    globalDay: policy.globalDay,
    pendingEmail: policy.pendingEmail,
  });
  const version = policy.updatedAt.toISOString();
  return (
    <SettingsPage
      title="Seguridad"
      description={
        canManage
          ? "Consulta los límites de registro y el historial de cambios administrativos."
          : "Consulta los límites de registro de pedidos."
      }
    >
      <SettingsColumns
        context={
          <SettingsSection
            id="security-scope"
            title="Aplicación de los límites"
            description="Los valores se comparten entre las instancias del Gestor. Los cambios se aplican al guardar."
          >
            <dl className="mt-3 divide-y divide-border border-y border-border text-sm">
              <div className="py-3">
                <dt className="text-xs text-muted-foreground">Acceso</dt>
                <dd className="mt-1 font-medium">{canManage ? "Administración" : "Solo lectura"}</dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-muted-foreground">Último cambio</dt>
                <dd className="mt-1 break-words font-medium">{policy.updatedBy || "Configuración inicial"}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              La protección del tráfico HTTP se configura en el firewall de Vercel. No se almacenan direcciones IP en
              texto claro.
            </p>
          </SettingsSection>
        }
      >
        <SecuritySettings key={version} policy={values} version={version} canManage={canManage} />
        {canManage ? <ManagementAuditPanel rows={auditRows} /> : null}
      </SettingsColumns>
    </SettingsPage>
  );
}
