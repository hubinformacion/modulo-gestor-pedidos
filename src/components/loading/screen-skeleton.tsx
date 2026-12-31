"use client";
import type { ReactNode } from "react";
import { Skeleton } from "boneyard-js/react";
import type { SkeletonResult } from "boneyard-js";

const patterns = {
  back: { height: 16, bones: [[0, 0, 600, 12, 3]] },
  fiveTabs: {
    height: 56,
    bones: [
      [12, 14, 155, 26, 5],
      [192, 14, 155, 26, 5],
      [372, 14, 135, 26, 5],
      [532, 14, 180, 26, 5],
      [742, 14, 140, 26, 5],
    ],
  },
  inventoryTable: {
    height: 554,
    bones: [
      [0, 0, 1120, 48, 0, true],
      ...Array.from({ length: 9 }, (_, i) => [12 + i * 123, 18, 90, 11, 3]),
      ...Array.from({ length: 5 }, (_, i) => [
        [12, 85 + i * 100, 90, 12, 3],
        [135, 76 + i * 100, 180, 16, 4],
        [350, 85 + i * 100, 120, 13, 3],
        [505, 78 + i * 100, 100, 25, 6],
        [640, 85 + i * 100, 70, 13, 3],
        [745, 85 + i * 100, 70, 13, 3],
        [845, 85 + i * 100, 40, 13, 3],
        [910, 78 + i * 100, 70, 25, 6],
        [1005, 75 + i * 100, 95, 32, 7],
      ]).flat(),
    ],
  },
  loginMark: { height: 32, bones: [[0, 0, 600, 32, 4]] },
  loginHeading: {
    height: 68,
    bones: [
      [145, 1, 310, 28, 4],
      [108, 48, 384, 12, 3],
    ],
  },
  heading: {
    height: 62,
    bones: [
      [0, 0, 280, 29, 4],
      [0, 43, 480, 12, 3],
    ],
  },
  field: {
    height: 64,
    bones: [
      [0, 0, 170, 9, 3],
      [0, 21, 600, 43, 8],
    ],
  },
  action: { height: 40, bones: [[0, 0, 600, 40, 8]] },
  tabs: {
    height: 56,
    bones: [
      [10, 12, 140, 30, 6],
      [220, 12, 140, 30, 6],
      [430, 12, 140, 30, 6],
    ],
  },
  fourTabs: {
    height: 56,
    bones: [
      [8, 12, 110, 30, 6],
      [160, 12, 110, 30, 6],
      [312, 12, 110, 30, 6],
      [464, 12, 110, 30, 6],
    ],
  },
  lines: {
    height: 150,
    bones: [
      [0, 0, 240, 15, 4],
      [0, 37, 530, 11, 3],
      [0, 70, 420, 11, 3],
      [0, 103, 480, 11, 3],
      [0, 136, 260, 11, 3],
    ],
  },
  summary: {
    height: 245,
    bones: [
      [0, 0, 270, 16, 4],
      [0, 45, 380, 12, 3],
      [460, 45, 140, 12, 3],
      [0, 84, 360, 12, 3],
      [460, 84, 140, 12, 3],
      [0, 130, 290, 12, 3],
      [460, 130, 140, 12, 3],
      [0, 175, 240, 12, 3],
      [460, 175, 140, 12, 3],
      [0, 218, 160, 21, 4],
      [420, 218, 180, 21, 4],
    ],
  },
  publication: {
    height: 125,
    bones: [
      [0, 0, 140, 21, 5],
      [0, 40, 430, 17, 4],
      [0, 72, 260, 10, 3],
      [0, 101, 130, 19, 4],
      [400, 93, 200, 32, 7],
    ],
  },
  preview: {
    height: 290,
    bones: [
      [0, 0, 310, 18, 4],
      [0, 44, 600, 66, 8],
      [0, 132, 600, 150, 9, true],
      [130, 165, 340, 13, 3],
      [130, 199, 260, 10, 3],
      [130, 232, 310, 10, 3],
    ],
  },
  ordersTable: {
    height: 388,
    bones: [
      [0, 0, 1200, 48, 0, true],
      ...Array.from({ length: 9 }, (_, i) => [12 + i * 132, 18, 105, 10, 3]),
      ...Array.from({ length: 5 }, (_, i) => [
        [12, 76 + i * 64, 95, 12, 3],
        [135, 76 + i * 64, 100, 12, 3],
        [265, 71 + i * 64, 130, 13, 3],
        [265, 94 + i * 64, 100, 9, 3],
        [425, 71 + i * 64, 110, 26, 8],
        [560, 76 + i * 64, 85, 12, 3],
        [675, 76 + i * 64, 100, 12, 3],
        [800, 71 + i * 64, 90, 26, 8],
        [920, 76 + i * 64, 90, 12, 3],
        [1040, 65 + i * 64, 140, 36, 8],
      ]).flat(),
    ],
  },
  table: {
    height: 388,
    bones: [
      [0, 0, 960, 48, 0, true],
      [18, 18, 95, 10, 3],
      [170, 18, 150, 10, 3],
      [440, 18, 95, 10, 3],
      [620, 18, 90, 10, 3],
      ...Array.from({ length: 5 }, (_, i) => [
        [18, 76 + i * 64, 96, 12, 3],
        [170, 71 + i * 64, 190, 13, 3],
        [170, 93 + i * 64, 145, 9, 3],
        [440, 71 + i * 64, 120, 26, 8],
        [620, 77 + i * 64, 90, 12, 3],
        [800, 65 + i * 64, 140, 36, 8],
      ]).flat(),
    ],
  },
} as const;

function Bones({ kind }: { kind: keyof typeof patterns }) {
  const pattern = patterns[kind];
  const width =
    kind === "ordersTable"
      ? 1200
      : kind === "table"
        ? 960
        : kind === "inventoryTable"
          ? 1120
          : kind === "fiveTabs"
            ? 900
            : 600;
  // Patterns are authored in pixels; Boneyard expects horizontal coordinates in percent.
  const bones: SkeletonResult = {
    name: `loading-${kind}`,
    viewportWidth: width,
    width,
    height: pattern.height,
    bones: pattern.bones.map(([x, y, w, h, radius, container]) => ({
      x: (Number(x) / width) * 100,
      y: Number(y),
      w: (Number(w) / width) * 100,
      h: Number(h),
      r: radius as number,
      c: container === true,
    })),
  };

  return (
    <div aria-hidden="true" data-loading-bones>
      <Skeleton
        loading
        initialBones={bones}
        color="#eeedf0"
        animate="pulse"
        fallback={<div className="rounded-lg bg-muted motion-safe:animate-pulse" style={{ height: pattern.height }} />}
      >
        <div style={{ height: pattern.height }} />
      </Skeleton>
    </div>
  );
}
function LoadingRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="min-w-0">
      <div aria-hidden="true">{children}</div>
      <span className="sr-only">{label}…</span>
    </div>
  );
}
function Card({ children, lilac = false }: { children: ReactNode; lilac?: boolean }) {
  return (
    <div
      className={`min-w-0 rounded-xl border p-5 ${lilac ? "border-primary/15 bg-secondary/50" : "border-border bg-white"}`}
    >
      {children}
    </div>
  );
}
function Filters({
  count = 3,
  boxed = false,
  compact = false,
}: {
  count?: number;
  boxed?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      className={`mt-5 grid items-end gap-4 sm:grid-cols-2 ${count === 2 ? "xl:grid-cols-[minmax(0,1fr)_11rem_auto]" : count === 4 ? "xl:grid-cols-[minmax(12rem,1fr)_auto_auto_auto_auto]" : "xl:grid-cols-[minmax(0,1fr)_11rem_11rem_auto]"} ${compact ? "workspace-compact-filters" : boxed ? "workspace-filters" : ""}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <Bones key={i} kind="field" />
      ))}
      <div className="w-28">
        <Bones kind="action" />
      </div>
    </div>
  );
}
function Table({ inventory = false, orders = false }: { inventory?: boolean; orders?: boolean }) {
  return (
    <div className="mt-5 overflow-hidden rounded-[4px] border border-border">
      <div className={`divide-y divide-border ${orders ? "@min-[51rem]/inbox:hidden" : "md:hidden"}`}>
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="space-y-4 p-5">
            <Bones kind="back" />
            <Bones kind={inventory ? "lines" : "heading"} />
            <div className="grid grid-cols-2 gap-4">
              <Bones kind="field" />
              <Bones kind="field" />
            </div>
            <div className="w-36">
              <Bones kind="action" />
            </div>
          </div>
        ))}
      </div>
      <div className={`hidden overflow-x-auto ${orders ? "@min-[51rem]/inbox:block" : "md:block"}`}>
        <div className={orders ? "min-w-[960px]" : inventory ? "min-w-[1120px]" : "min-w-[850px]"}>
          <Bones kind={orders ? "ordersTable" : inventory ? "inventoryTable" : "table"} />
        </div>
      </div>
    </div>
  );
}

function WorkspaceHeadingBones() {
  return (
    <div className="flex flex-wrap justify-between gap-5">
      <div className="w-full max-w-xl">
        <Bones kind="heading" />
      </div>
      <div className="w-28">
        <Bones kind="action" />
      </div>
    </div>
  );
}
export function OrdersSkeleton() {
  return (
    <LoadingRegion label="Cargando pedidos">
      <div className="@container/inbox min-w-0">
        <WorkspaceHeadingBones />
        <div className="my-5 grid items-end gap-3 border-y border-border py-4 @min-[35rem]/inbox:grid-cols-2 @min-[52rem]/inbox:grid-cols-[minmax(0,1fr)_minmax(9rem,.5fr)_minmax(10rem,.6fr)_auto]">
          {Array.from({ length: 3 }, (_, index) => (
            <Bones key={index} kind="field" />
          ))}
          <div className="min-w-24">
            <Bones kind="action" />
          </div>
        </div>
        <Table orders />
      </div>
    </LoadingRegion>
  );
}
export function InventorySkeleton() {
  return (
    <LoadingRegion label="Cargando inventario">
      <WorkspaceHeadingBones />
      <div className="workspace-stock-metrics mt-5">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="workspace-stock-metric">
            <Bones kind="back" />
            <Bones kind="action" />
          </div>
        ))}
      </div>
      <Filters compact />
      <div className="mt-5 w-48">
        <Bones kind="back" />
      </div>
      <Table inventory />
    </LoadingRegion>
  );
}
export function AdminOrderSkeleton() {
  return (
    <LoadingRegion label="Cargando atención del pedido">
      <div className="@container/order w-full min-w-0 space-y-6">
        <WorkspaceHeadingBones />
        <div className="grid grid-cols-4 gap-3 border-b border-border">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="min-w-0 py-2">
              <Bones kind="action" />
            </div>
          ))}
        </div>
        <div className="grid items-start gap-x-8 gap-y-6 @min-[45rem]/order:grid-cols-[minmax(0,1fr)_minmax(14rem,clamp(14rem,28cqi,18rem))]">
          <div className="min-w-0 space-y-5">
            <div className="max-w-lg">
              <Bones kind="heading" />
            </div>
            <div className="border-y border-border py-4">
              <Bones kind="action" />
            </div>
            <Bones kind="summary" />
          </div>
          <div className="border-t border-border pt-5 @min-[45rem]/order:border-l @min-[45rem]/order:border-t-0 @min-[45rem]/order:pl-5 @min-[45rem]/order:pt-0">
            <Bones kind="lines" />
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
function PublicLoading({ tracking = false }: { tracking?: boolean }) {
  return (
    <main id="contenido" className="public-order-surface mx-auto w-full max-w-[88rem] px-4 py-6 sm:px-8 sm:py-8">
      <LoadingRegion label={tracking ? "Cargando seguimiento del pedido" : "Cargando publicaciones"}>
        <div
          className={`mb-5 border-b border-border pb-3 sm:mb-6 ${tracking ? "" : "[html[data-fec-embedded=true]_&]:hidden"}`}
        >
          <div className={`max-w-80 ${tracking ? "" : "mx-auto"}`}>
            <Bones kind="heading" />
          </div>
        </div>
        <div
          className={`grid min-w-0 items-start gap-4 min-[900px]:grid-cols-[minmax(0,1fr)_16rem] min-[1120px]:gap-5 min-[1320px]:gap-6 ${
            tracking
              ? "min-[1120px]:grid-cols-[8.5rem_minmax(0,1fr)_17.5rem] min-[1320px]:grid-cols-[10rem_minmax(0,1fr)_19rem]"
              : "min-[1120px]:grid-cols-[minmax(0,1fr)_17.5rem] min-[1320px]:grid-cols-[minmax(0,1fr)_19rem] standalone-frame:min-[1120px]:grid-cols-[8.5rem_minmax(0,1fr)_17.5rem] standalone-frame:min-[1320px]:grid-cols-[10rem_minmax(0,1fr)_19rem]"
          }`}
        >
          <div
            className={`min-w-0 rounded-sm border border-border bg-muted/35 min-[900px]:col-span-2 ${tracking ? "min-[1120px]:col-span-1" : "standalone-frame:min-[1120px]:col-span-1"}`}
          >
            <div className={tracking ? "min-[1120px]:hidden" : "standalone-frame:min-[1120px]:hidden"}>
              <Bones kind={tracking ? "tabs" : "fourTabs"} />
            </div>
            <div
              className={`hidden divide-y divide-border ${tracking ? "min-[1120px]:block" : "standalone-frame:min-[1120px]:block"}`}
            >
              {Array.from({ length: tracking ? 3 : 4 }, (_, index) => (
                <div key={index} className="p-2">
                  <Bones kind="back" />
                </div>
              ))}
            </div>
          </div>
          <div className="min-w-0 rounded-sm border border-border">
            <div className="border-b border-border bg-muted/40 px-4 py-4">
              <Bones kind="back" />
            </div>
            <div className="space-y-4 p-4 sm:p-6">
              {tracking ? (
                <>
                  <Bones kind="summary" />
                  <Bones kind="lines" />
                </>
              ) : (
                <>
                  <Bones kind="field" />
                  <div className="divide-y divide-border rounded-sm border border-border">
                    {Array.from({ length: 3 }, (_, index) => (
                      <div key={index} className="p-3">
                        <Bones kind="publication" />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
          <aside className="min-w-0 rounded-sm border border-border p-4">
            <Bones kind="summary" />
          </aside>
        </div>
      </LoadingRegion>
    </main>
  );
}
export function TrackingSkeleton() {
  return <PublicLoading tracking />;
}
export function PublicationSkeleton() {
  return <PublicLoading />;
}
export function LoginSkeleton({ checking = false }: { checking?: boolean }) {
  return (
    <main id="contenido" className="login-surface">
      <div className="login-card">
        <LoadingRegion label={checking ? "Comprobando acceso" : "Cargando inicio de sesión"}>
          <div className="login-brand">
            <div className="w-8">
              <Bones kind="loginMark" />
            </div>
            <div className="w-28">
              <Bones kind="back" />
            </div>
          </div>
          <div className="login-introduction">
            <Bones kind="loginHeading" />
          </div>
          <div className="mt-5">
            <Bones kind="action" />
          </div>
          <div className="login-access-note">
            <div className="w-1/2">
              <Bones kind="back" />
            </div>
          </div>
        </LoadingRegion>
      </div>
    </main>
  );
}

export function DiscountsSkeleton({ coupons = false }: { coupons?: boolean }) {
  return (
    <LoadingRegion label={coupons ? "Cargando cupones" : "Cargando promociones"}>
      <WorkspaceHeadingBones />
      <div className="workspace-table-toolbar mt-6">
        <div className="w-32">
          <Bones kind="back" />
        </div>
        <div className="w-40">
          <Bones kind="action" />
        </div>
      </div>
      <Table />
    </LoadingRegion>
  );
}

export function DashboardSkeleton() {
  return (
    <LoadingRegion label="Cargando reporte">
      <WorkspaceHeadingBones />
      <div className="mt-5 border-b border-border">
        <Bones kind="tabs" />
      </div>
      <Filters compact />
      <div className="workspace-stock-metrics mt-5">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="workspace-stock-metric">
            <Bones kind="back" />
            <Bones kind="action" />
          </div>
        ))}
      </div>
      <div className="workspace-panel-grid mt-5">
        <div className="min-w-0 space-y-5">
          <Bones kind="preview" />
          <Bones kind="preview" />
        </div>
        <aside className="workspace-context">
          <Bones kind="lines" />
        </aside>
      </div>
    </LoadingRegion>
  );
}

export function GuideSkeleton() {
  return (
    <LoadingRegion label="Cargando guía de uso">
      <WorkspaceHeadingBones />
      <div className="workspace-panel-grid mt-6">
        <aside className="workspace-context min-[1200px]:col-start-2 min-[1200px]:row-start-1">
          <Bones kind="lines" />
        </aside>
        <div className="min-w-0 min-[1200px]:col-start-1 min-[1200px]:row-start-1">
          <Bones kind="back" />
          <div className="mt-4">
            <Card>
              <Bones kind="heading" />
              <Bones kind="lines" />
              <Bones kind="lines" />
            </Card>
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
