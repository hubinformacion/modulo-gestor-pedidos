import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

export function SettingsPage({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="@container space-y-6 sm:space-y-8">
      <header className="border-b border-border pb-4 sm:pb-5">
        <h1 className="page-heading">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
      </header>
      {children}
    </div>
  );
}

export function SettingsSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="min-w-0 scroll-mt-20">
      <h2 id={id} className="text-base font-semibold">
        {title}
      </h2>
      {description ? (
        <p className="mt-1.5 max-w-[65ch] text-sm leading-6 text-muted-foreground">{description}</p>
      ) : null}
      {children}
    </section>
  );
}

export function SettingsColumns({
  children,
  context,
  className,
}: {
  children: ReactNode;
  context: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid min-w-0 items-start gap-y-6 @min-[43rem]:grid-cols-[minmax(0,1fr)_17rem] @min-[62rem]:grid-cols-[minmax(0,1fr)_19rem]",
        className,
      )}
    >
      <div className="min-w-0 space-y-8 @min-[43rem]:pr-6">{children}</div>
      <aside className="min-w-0 space-y-6 border-t border-border pt-4 @min-[43rem]:border-l @min-[43rem]:border-t-0 @min-[43rem]:pl-6 @min-[43rem]:pt-0">
        {context}
      </aside>
    </div>
  );
}
