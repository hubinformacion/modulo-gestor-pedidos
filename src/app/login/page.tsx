import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { LoginButton } from "@/components/access/login-button";
import { isAuthConfigured } from "@/shared/config/env";

export const metadata: Metadata = { title: "Ingresar" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { error } = await searchParams;
  const configured = isAuthConfigured();
  const message = !configured || error === "service_unavailable"
    ? "El inicio de sesión está temporalmente no disponible. Intenta más tarde."
    : error
      ? "No se pudo autorizar el ingreso. Usa un correo autorizado o contacta al administrador."
      : null;

  return (
    <main id="contenido" className="login-surface">
      <section className="login-card enter-page" aria-labelledby="login-title">
        <header className="login-brand">
          {/* Local institutional SVG shared with the favicon and internal sidebar. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/isotipo.svg" width={32} height={32} alt="Universidad Continental" />
          <span className="text-right text-sm font-semibold">Fondo Editorial</span>
        </header>
        <div className="login-introduction">
          <h1 id="login-title" className="page-heading">Iniciar sesión</h1>
          <ul aria-label="Tareas disponibles según tus permisos" className="mt-4 list-disc space-y-1.5 pl-5 text-left text-sm leading-normal text-muted-foreground marker:text-primary">
            <li>Consultar y atender pedidos</li>
            <li>Validar pagos y registrar números de comprobante</li>
            <li>Coordinar despachos, recojos y entregas</li>
            <li>Gestionar inventario, campañas y cupones</li>
            <li>Consultar reportes de pedidos e inventario</li>
          </ul>
        </div>
        {message ? <p role="alert" className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900">{message}</p> : null}
        <div className="mt-5"><LoginButton configured={configured} /></div>
        <div className="login-access-note"><ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden="true" /><p>Acceso exclusivo para cuentas autorizadas.</p></div>
      </section>
    </main>
  );
}
