"use client";

import { Button } from "@/components/ui/button";

export default function OrderError({ reset }: { reset: () => void }) {
  return (
    <main id="contenido" className="public-order-surface mx-auto w-full max-w-[88rem] px-4 py-6 sm:px-8 sm:py-8">
      <section role="alert" className="max-w-lg rounded-sm border border-border bg-muted/25 p-5">
        <h1 className="page-heading">No pudimos cargar las publicaciones</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Comprueba tu conexión e intenta nuevamente. Tu pedido aún no se ha registrado.
        </p>
        <Button className="mt-4 h-11 px-5" onClick={reset}>
          Reintentar
        </Button>
      </section>
    </main>
  );
}
