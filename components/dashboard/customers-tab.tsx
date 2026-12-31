"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import BarChartCard from "@/components/charts/bar-chart-card";
import type { DashboardData } from "@/lib/queries/dashboard";

interface CustomersTabProps {
  data: DashboardData;
}

type CustomerGroup = "location" | "booking_channel";
type CustomerMetric = "returning" | "foreigner" | "female";
type CustomerChartRow = { group: string; rate: number };

const CUSTOMER_GROUPS: { value: CustomerGroup; label: string }[] = [
  { value: "location", label: "Location" },
  { value: "booking_channel", label: "Channel" },
];

const CUSTOMER_METRICS: {
  value: CustomerMetric;
  label: string;
  rateKey: "returning_rate" | "foreigner_rate" | "female_rate";
  numeratorKey: "returning_count" | "foreigner_count" | "female_count";
  denominatorKeys:
    | ["new_count", "returning_count"]
    | ["vietnamese_count", "foreigner_count"]
    | ["male_count", "female_count"];
}[] = [
  {
    value: "returning",
    label: "Returning",
    rateKey: "returning_rate",
    numeratorKey: "returning_count",
    denominatorKeys: ["new_count", "returning_count"],
  },
  {
    value: "foreigner",
    label: "Foreigner",
    rateKey: "foreigner_rate",
    numeratorKey: "foreigner_count",
    denominatorKeys: ["vietnamese_count", "foreigner_count"],
  },
  {
    value: "female",
    label: "Female",
    rateKey: "female_rate",
    numeratorKey: "female_count",
    denominatorKeys: ["male_count", "female_count"],
  },
];

export default function CustomersTab({ data }: CustomersTabProps) {
  const [group, setGroup] = useState<CustomerGroup>("location");
  const [metricValue, setMetricValue] = useState<CustomerMetric>("returning");
  const metric =
    CUSTOMER_METRICS.find(({ value }) => value === metricValue) ??
    CUSTOMER_METRICS[0];
  const chartData = useMemo(() => {
    const grouped = data.customer_profile_by_group.filter(
      (row) => row.group_dimension === group
    );
    const numerator = grouped.reduce(
      (sum, row) => sum + row[metric.numeratorKey],
      0
    );
    const denominator = grouped.reduce(
      (sum, row) =>
        sum + row[metric.denominatorKeys[0]] + row[metric.denominatorKeys[1]],
      0
    );

    return {
      data: grouped
        .map((row): CustomerChartRow => ({
          group: row.group_segment,
          rate: row[metric.rateKey],
        }))
        .sort((left, right) => left.group.localeCompare(right.group)),
      averageRate:
        denominator === 0
          ? 0
          : Math.round((numerator / denominator) * 10000) / 100,
    };
  }, [data.customer_profile_by_group, group, metric]);

  const controls = (
    <div className="flex flex-col gap-2 sm:flex-row sm:gap-4">
      <fieldset className="flex flex-col gap-1">
        <legend className="text-muted-foreground text-xs font-medium">
          Y-axis · Group by
        </legend>
        <div className="flex gap-1">
          {CUSTOMER_GROUPS.map(({ value, label }) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={group === value ? "secondary" : "outline"}
              className={
                group === value
                  ? "border-chart-3/50 bg-chart-3 text-foreground hover:bg-chart-3/80"
                  : undefined
              }
              aria-pressed={group === value}
              onClick={() => setGroup(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-muted-foreground text-xs font-medium">
          X-axis · Rate
        </legend>
        <div className="flex gap-1">
          {CUSTOMER_METRICS.map(({ value, label }) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={metricValue === value ? "secondary" : "outline"}
              className={
                metricValue === value
                  ? "border-chart-2/50 bg-chart-2 text-foreground hover:bg-chart-2/80"
                  : undefined
              }
              aria-pressed={metricValue === value}
              onClick={() => setMetricValue(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </fieldset>
    </div>
  );

  return (
    <BarChartCard
      title="Customer Profile"
      description={`Share of ${metric.label.toLowerCase()} customers by ${group === "location" ? "location" : "booking channel"}; dotted line shows the overall rate`}
      data={chartData.data}
      xKey="group"
      valueKey="rate"
      barName={`${metric.label} rate`}
      valueFormat="percent"
      yDomain={[0, 100]}
      tooltipLabel={`${metric.label} rate`}
      layout="horizontal"
      referenceLine={{ value: chartData.averageRate }}
      headerAction={controls}
    />
  );
}
