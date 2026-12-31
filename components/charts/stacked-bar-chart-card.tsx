"use client";

import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
  type TooltipPayloadEntry,
} from "recharts";

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type StackValueMode = "count" | "percent";

type StackedBarCardProps<T extends Record<string, unknown>> = {
  title: string;
  description: string;
  data: T[];
  xKey: keyof T & string;
  stackKeys: string[];
  stackLabels?: Record<string, string>;
  headerAction?: ReactNode;
  valueMode?: StackValueMode;
  yDomain?: [number, number];
  barColors?: string[];
  showLegend?: boolean;
  layout?: "vertical" | "horizontal";
};

const DEFAULT_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
  "var(--chart-8)",
  "var(--chart-9)",
  "var(--chart-10)",
];

function toNumber(value: unknown): number {
  return Number(value ?? 0);
}

function StackedBarTooltip({
  active,
  label,
  payload,
  valueMode,
  stackLabels,
}: TooltipContentProps & {
  valueMode: StackValueMode;
  stackLabels?: Record<string, string>;
}) {
  const visibleItems = (payload ?? []).filter(
    (item: TooltipPayloadEntry) => toNumber(item.value) !== 0
  );

  if (!active || visibleItems.length === 0) return null;

  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <p className="mb-1 font-medium">{label}</p>
      <ul className="space-y-1">
        {visibleItems.map((item: TooltipPayloadEntry, index: number) => {
          const numeric = toNumber(item.value);
          const name = String(item.name ?? item.dataKey ?? "");
          const segmentLabel = stackLabels?.[name] ?? name;
          const formattedValue =
            valueMode === "percent"
              ? `${numeric.toFixed(1)}%`
              : String(Math.round(numeric));

          return (
            <li
              key={`${name}-${index}`}
              className="flex items-center justify-between gap-4 text-foreground"
            >
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: item.color ?? item.fill }}
                />
                {segmentLabel}
              </span>
              <span>{formattedValue}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function StackedBarCard<T extends Record<string, unknown>>({
  title,
  description,
  data,
  xKey,
  stackKeys,
  stackLabels,
  headerAction,
  valueMode = "count",
  yDomain,
  barColors = DEFAULT_COLORS,
  showLegend = true,
  layout = "vertical",
}: StackedBarCardProps<T>) {
  const chartData = data.map((row) => {
    const groupName = String(row[xKey] ?? "Unknown");
    return {
      __label: groupName,
      ...Object.fromEntries(
        stackKeys.map((key) => [key, toNumber(row[key])])
      ),
    };
  });

  const activeYDomain =
    yDomain ?? (valueMode === "percent" ? [0, 100] : undefined);
  const isHorizontal = layout === "horizontal";
  const activeBarColors = barColors.slice(
    -Math.min(stackKeys.length, barColors.length)
  );

  if (data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
          {headerAction ? <CardAction>{headerAction}</CardAction> : null}
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          No data available for the selected period.
        </CardContent>
      </Card>
    );
  }

  const formatTick = (value: number) =>
    valueMode === "percent" ? `${value.toFixed(0)}%` : `${Math.round(value)}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {headerAction ? <CardAction>{headerAction}</CardAction> : null}
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout={isHorizontal ? "vertical" : "horizontal"}
              reverseStackOrder={false}
              margin={{ top: 16, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                stroke="var(--border)"
                vertical={isHorizontal}
                horizontal={!isHorizontal}
              />
              {isHorizontal ? (
                <>
                  <XAxis
                    type="number"
                    domain={activeYDomain}
                    tickFormatter={formatTick}
                    tickLine={false}
                    axisLine={false}
                    stroke="var(--muted-foreground)"
                    fontSize={12}
                  />
                  <YAxis
                    type="category"
                    dataKey="__label"
                    width={90}
                    tickLine={false}
                    axisLine={false}
                    stroke="var(--muted-foreground)"
                    fontSize={12}
                  />
                </>
              ) : (
                <>
                  <XAxis
                    dataKey="__label"
                    tickLine={false}
                    axisLine={false}
                    stroke="var(--muted-foreground)"
                    fontSize={12}
                  />
                  <YAxis
                    allowDecimals={false}
                    domain={activeYDomain}
                    tickFormatter={formatTick}
                    tickLine={false}
                    axisLine={false}
                    stroke="var(--muted-foreground)"
                    fontSize={12}
                  />
                </>
              )}
              <Tooltip
                content={(props) => (
                  <StackedBarTooltip
                    {...props}
                    valueMode={valueMode}
                    stackLabels={stackLabels}
                  />
                )}
              />
              {showLegend && (
                <Legend
                  content={() => (
                    <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1">
                      {stackKeys.map((key, index) => (
                        <li
                          key={key}
                          className="flex items-center gap-1.5 text-sm text-foreground"
                        >
                          <span
                            aria-hidden="true"
                            className="size-2.5 shrink-0 rounded-[2px]"
                            style={{
                              backgroundColor:
                                activeBarColors[index % activeBarColors.length],
                            }}
                          />
                          {stackLabels?.[key] ?? key}
                        </li>
                      ))}
                    </ul>
                  )}
                />
              )}
              {stackKeys.map((key, index) => (
                <Bar
                  key={key}
                  dataKey={key}
                  stackId="stack"
                  fill={activeBarColors[index % activeBarColors.length]}
                  radius={
                    isHorizontal
                      ? index === stackKeys.length - 1
                        ? [0, 4, 4, 0]
                        : [0, 0, 0, 0]
                      : index === stackKeys.length - 1
                        ? [4, 4, 0, 0]
                        : [0, 0, 0, 0]
                  }
                  name={stackLabels?.[key] ?? key}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
