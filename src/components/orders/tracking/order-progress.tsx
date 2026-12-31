"use client";

import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { ChevronLeft, ChevronRight, Package } from "lucide-react";
import { scrollWizardTo } from "@/components/orders/purchase/scroll";
import { orderProgress, type ProgressOrder } from "@/modules/orders/domain/progress";
import { cn } from "@/shared/utils/cn";

const wideView = "(min-width: 1120px)";

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(wideView);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function CustomerProgress({ order, panels }: { order: ProgressOrder; panels: ReactNode[] }) {
  const root = useRef<HTMLElement>(null);
  const progress = orderProgress(order);
  const steps = [order.isComplimentary ? "Comprobantes" : "Pago", "Distribución", "Entrega"];
  const [selected, setSelected] = useState(Math.max(0, progress.index));
  const wide = useSyncExternalStore(
    subscribeToWidth,
    () => window.matchMedia(wideView).matches,
    () => false,
  );
  const delivered = order.orderStatus === "ENTREGADO";
  const canNavigate = () => !document.querySelector('[data-order-editing="true"]');

  function moveTo(index: number) {
    if (!canNavigate()) return;
    setSelected(index);
    scrollWizardTo(root.current);
  }

  return (
    <section ref={root} className="min-w-0">
      <Tabs.Root
        value={selected}
        orientation={wide ? "vertical" : "horizontal"}
        onValueChange={(value) => {
          if (typeof value === "number" && canNavigate()) setSelected(value);
        }}
        className="grid min-w-0 items-start gap-4 min-[1120px]:grid-cols-[8.5rem_minmax(0,1fr)] min-[1120px]:gap-5 min-[1320px]:grid-cols-[10rem_minmax(0,1fr)] min-[1320px]:gap-6"
      >
        <Tabs.List
          aria-label="Etapas de tu pedido"
          className="grid min-w-0 grid-cols-3 divide-x divide-border rounded-sm border border-border bg-white min-[1120px]:sticky min-[1120px]:top-5 min-[1120px]:grid-cols-1 min-[1120px]:divide-x-0 min-[1120px]:divide-y"
        >
          {steps.map((step, index) => {
            const current = index === progress.index;
            const complete = delivered || index < progress.index;
            return (
              <Tabs.Tab
                key={step}
                value={index}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1.5 border-b-2 border-transparent px-1 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-offset-[-3px] sm:flex-row sm:gap-2 min-[1120px]:min-h-12 min-[1120px]:justify-start min-[1120px]:border-b-0 min-[1120px]:border-l-2 min-[1120px]:px-2.5",
                  selected === index && "border-primary bg-secondary/70 text-primary hover:bg-secondary/70",
                )}
              >
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-sm border border-border text-[.6875rem] tabular-nums",
                    current
                      ? "border-primary bg-primary text-white"
                      : complete
                        ? "border-primary/25 bg-secondary text-primary"
                        : "bg-muted/50",
                  )}
                >
                  {index + 1}
                </span>
                {step}
              </Tabs.Tab>
            );
          })}
        </Tabs.List>

        <div className="min-w-0 rounded-sm border border-border bg-white">
          <div className="flex items-start gap-3 border-b border-border bg-secondary/35 px-4 py-4 sm:px-5">
            <Package className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-semibold tracking-tight">{progress.title}</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{progress.description}</p>
            </div>
          </div>
          {panels.map((panel, index) => (
            <Tabs.Panel key={index} value={index} className="step-panel min-w-0 p-4 outline-offset-[-3px] sm:p-5">
              {panel}
            </Tabs.Panel>
          ))}
          <div className="flex min-h-14 items-center justify-between gap-2 border-t border-border bg-muted/40 px-4 py-1.5 sm:px-5">
            <button
              type="button"
              disabled={selected === 0}
              className="inline-flex min-h-11 items-center gap-1 text-xs text-muted-foreground hover:text-foreground disabled:invisible"
              onClick={() => moveTo(selected - 1)}
            >
              <ChevronLeft className="size-3.5" aria-hidden="true" />
              Anterior
            </button>
            <span className="text-center text-xs text-muted-foreground">
              Etapa {selected + 1} de {steps.length}
            </span>
            <button
              type="button"
              disabled={selected === steps.length - 1}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary hover:underline disabled:invisible"
              onClick={() => moveTo(selected + 1)}
            >
              Siguiente
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </Tabs.Root>
    </section>
  );
}
