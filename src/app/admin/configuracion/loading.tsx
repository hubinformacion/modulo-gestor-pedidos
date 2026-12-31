export default function SettingsLoading() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Cargando configuración</span>
      <div className="@container motion-safe:animate-pulse" aria-hidden="true">
        <div className="space-y-3 border-b border-border pb-5">
          <div className="h-8 w-36 rounded bg-muted" />
          <div className="h-4 w-3/4 max-w-80 rounded bg-muted" />
        </div>
        <div className="mt-6 grid gap-y-6 @min-[43rem]:grid-cols-[minmax(0,1fr)_17rem] @min-[62rem]:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="divide-y divide-border border-y border-border @min-[43rem]:mr-6">
            <div className="bg-muted/60 px-3 py-3">
              <div className="h-4 w-28 rounded bg-muted" />
            </div>
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-center justify-between gap-6 px-3 py-4">
                <div className="h-4 w-40 rounded bg-muted" />
                <div className="h-4 w-16 rounded bg-muted" />
              </div>
            ))}
          </div>
          <div className="space-y-4 border-t border-border pt-4 @min-[43rem]:border-l @min-[43rem]:border-t-0 @min-[43rem]:pl-6 @min-[43rem]:pt-0">
            <div className="h-4 w-28 rounded bg-muted" />
            <div className="h-10 rounded bg-muted" />
            <div className="h-8 w-24 rounded bg-muted" />
          </div>
        </div>
      </div>
    </div>
  );
}
