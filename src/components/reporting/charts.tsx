"use client";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { formatMoney } from "@/modules/orders/domain/money";
import type { DashboardData } from "@/modules/reporting/domain/types";
const config = {
  requestedCents: { label: "Solicitado", color: "#6802C1" },
  verifiedCents: { label: "Verificado", color: "#9580b4" },
  count: { label: "Pedidos", color: "#6802C1" },
};
function Empty() {
  return (
    <div className="flex min-h-32 items-center justify-center rounded-md border border-dashed border-border bg-muted/50 text-sm text-muted-foreground">
      Sin pedidos en este período.
    </div>
  );
}
function ShortDate({ value }: { value: string }) {
  return (
    <span>
      {value.slice(8, 10)}/{value.slice(5, 7)}
    </span>
  );
}
export function TrendChart({ trend, money = false }: { trend: DashboardData["trend"]; money?: boolean }) {
  if (!trend.some((point) => point.count)) return <Empty />;
  return (
    <ChartContainer
      config={config}
      className="h-64 w-full"
      aria-label={money ? "Evolución del importe solicitado y verificado" : "Pedidos registrados por día"}
    >
      <LineChart accessibilityLayer data={trend} margin={{ top: 12, left: 0, right: 12, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          minTickGap={32}
          tickFormatter={(day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={64}
          allowDecimals={false}
          tickFormatter={(value: number) => (money ? `S/ ${Math.round(value / 100)}` : String(value))}
        />
        <ChartTooltip
          isAnimationActive={false}
          content={
            <ChartTooltipContent
              labelFormatter={(label) => <ShortDate value={String(label)} />}
              formatter={(value, name) => (
                <div className="flex w-full min-w-36 justify-between gap-4 text-xs">
                  <span>{money ? (name === "requestedCents" ? "Solicitado" : "Verificado") : "Pedidos"}</span>
                  <strong>{money ? formatMoney(Number(value)) : String(value)}</strong>
                </div>
              )}
            />
          }
        />
        <Line
          dataKey={money ? "requestedCents" : "count"}
          type="linear"
          stroke="#6802C1"
          strokeWidth={2}
          dot={trend.length <= 7}
          isAnimationActive={false}
        />
        {money ? (
          <Line
            dataKey="verifiedCents"
            type="linear"
            stroke="#9580b4"
            strokeWidth={2}
            strokeDasharray="4 4"
            dot={false}
            isAnimationActive={false}
          />
        ) : null}
      </LineChart>
    </ChartContainer>
  );
}
