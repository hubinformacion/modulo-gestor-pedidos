"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Info } from "lucide-react";
import type { RoleGuide } from "@/components/guides/content";

export function WorkflowGuide({ guide }: { guide: RoleGuide }) {
  const [selected, setSelected] = useState(0);
  const id = useId();
  const step = guide.steps[selected];

  return (
    <div className="workspace-panel-grid mt-6">
      <aside
        className="workspace-context min-[1200px]:col-start-2 min-[1200px]:row-start-1"
        aria-label="Etapas de la guía"
      >
        <h2 className="text-sm font-semibold">Etapas de atención</h2>
        <ol className="mt-2 grid gap-1 sm:grid-cols-2 min-[1200px]:grid-cols-1">
          {guide.steps.map((node, index) => (
            <li key={node.title} className="min-w-0">
              <button
                type="button"
                id={`${id}-step-${index}`}
                aria-controls={`${id}-detail`}
                aria-pressed={selected === index}
                className="flex min-h-11 w-full items-start gap-2.5 rounded-md border border-transparent px-2 py-2 text-left transition-colors hover:bg-muted aria-pressed:border-primary/20 aria-pressed:bg-secondary aria-pressed:text-primary"
                onClick={() => setSelected(index)}
              >
                <span
                  aria-hidden="true"
                  className="grid size-5 shrink-0 place-items-center rounded border border-current font-mono text-[11px]"
                >
                  {index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-5">{node.title}</span>
                  {node.optional ? (
                    <span className="block text-xs text-muted-foreground">{node.branchLabel ?? "En paralelo"}</span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <section className="mt-5 border-t border-border pt-4" aria-label="Recordatorios">
          <h2 className="text-sm font-semibold">Antes de continuar</h2>
          <ul className="mt-2 space-y-2">
            {guide.reminders.map((reminder) => (
              <li key={reminder} className="flex gap-2 text-xs leading-5 text-muted-foreground">
                <Check aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
                {reminder}
              </li>
            ))}
          </ul>
        </section>
      </aside>

      <div className="min-w-0 min-[1200px]:col-start-1 min-[1200px]:row-start-1">
        <p className="mb-4 max-w-[65ch] text-sm leading-6 text-muted-foreground">{guide.intro}</p>
        <section
          id={`${id}-detail`}
          aria-labelledby={`${id}-step-${selected}`}
          className="overflow-hidden rounded-md border border-border"
        >
          <div key={selected} className="enter-page">
            <header className="border-b border-border bg-muted px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold">{step.title}</h2>
                <span className="text-xs text-muted-foreground">
                  Etapa {selected + 1} de {guide.steps.length}
                </span>
              </div>
            </header>
            <div className="space-y-5 p-4 sm:p-5">
              <p className="max-w-[65ch] text-sm leading-6">{step.description}</p>
              <div>
                <h3 className="text-sm font-semibold">Qué debes revisar</h3>
                <ul className="mt-2 space-y-2.5">
                  {step.checklist.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm leading-6">
                      <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-border pt-4">
                <h3 className="text-sm font-semibold">Qué ocurre después</h3>
                <p className="mt-1 text-sm leading-6">{step.result}</p>
                <div className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
                  <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                  <p>{step.exception}</p>
                </div>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
            <Link
              href={step.href}
              prefetch={false}
              className="inline-flex min-h-10 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-white hover:bg-primary-hover"
            >
              {step.link}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={selected === 0}
                onClick={() => setSelected(selected - 1)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs hover:bg-muted disabled:opacity-40"
              >
                <ArrowLeft aria-hidden="true" className="size-3.5" />
                Anterior
              </button>
              <button
                type="button"
                disabled={selected === guide.steps.length - 1}
                onClick={() => setSelected(selected + 1)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs hover:bg-muted disabled:opacity-40"
              >
                Siguiente
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </button>
            </div>
          </div>
        </section>
        <section className="mt-6 border-t border-border pt-4">
          <h2 className="mb-2 text-base font-semibold">Preguntas frecuentes</h2>
          <div className="divide-y divide-border">
            {guide.faq.map(({ question, answer }) => (
              <details key={question} className="py-2">
                <summary className="text-sm font-medium leading-6">{question}</summary>
                <p className="mt-1 max-w-[65ch] text-sm leading-6 text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
