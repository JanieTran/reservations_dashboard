"use client";

import { useMemo, useState } from "react";
import BarChartCard from "@/components/charts/bar-chart-card";
import DonutChart from "@/components/charts/donut-chart";
import StackedBarCard from "@/components/charts/stacked-bar-chart-card";
import { Button } from "@/components/ui/button";
import type { DashboardData } from "@/lib/queries/dashboard";
import type { ReservationsByLocationMixPoint } from "@/lib/queries/dashboard-types";

interface ReservationsTabProps {
  data: DashboardData;
}

type MixDimension = ReservationsByLocationMixPoint["dimension"];
type LocationMixChartRow = Record<string, string | number>;

const MIX_DIMENSIONS: { value: MixDimension; label: string }[] = [
  { value: "booking_channel", label: "Channel" },
  { value: "banquet_type", label: "Banquet type" },
  { value: "day_of_week", label: "Day of week" },
  { value: "lead_time", label: "Lead time" },
];

function locationMixChartData(
  rows: ReservationsByLocationMixPoint[],
  dimension: MixDimension
) {
  const dimensionRows = rows.filter((row) => row.dimension === dimension);
  const segmentOrders = new Map<string, number | null>();
  for (const row of dimensionRows) {
    segmentOrders.set(row.segment, row.segment_order);
  }
  const stackKeys = [...segmentOrders.keys()].sort((left, right) => {
    const leftOrder = segmentOrders.get(left);
    const rightOrder = segmentOrders.get(right);
    if (typeof leftOrder === "number" && typeof rightOrder === "number") {
      return leftOrder - rightOrder;
    }
    return left.localeCompare(right);
  });
  const locations = new Map<string, LocationMixChartRow>();

  for (const row of dimensionRows) {
    const location =
      locations.get(row.service_location_name) ??
      ({
        service_location_name: row.service_location_name,
      } satisfies LocationMixChartRow);
    location[row.segment] = row.rate;
    locations.set(row.service_location_name, location);
  }

  return {
    data: [...locations.values()].sort((left, right) =>
      String(left.service_location_name).localeCompare(
        String(right.service_location_name)
      )
    ),
    stackKeys,
  };
}

export default function ReservationsTab({ data }: ReservationsTabProps) {
  const [mixDimension, setMixDimension] =
    useState<MixDimension>("booking_channel");
  const locationMix = useMemo(
    () => locationMixChartData(data.reservations_by_location_mix, mixDimension),
    [data.reservations_by_location_mix, mixDimension]
  );
  const mixControls = (
    <div className="flex gap-1">
      {MIX_DIMENSIONS.map(({ value, label }) => (
        <Button
          key={value}
          type="button"
          size="sm"
          variant={mixDimension === value ? "default" : "outline"}
          aria-pressed={mixDimension === value}
          onClick={() => setMixDimension(value)}
        >
          {label}
        </Button>
      ))}
    </div>
  );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <section className="grid min-w-0 gap-4 lg:grid-cols-3">
        <DonutChart
          title="Channels"
          description="Reservations by booking source"
          data={data.booking_channel}
        />
        <DonutChart
          title="Banquet Type"
          description="Reservations by banquet type"
          data={data.banquet_type}
        />
        <BarChartCard
          title="Average Party Size"
          description="Average number of guests by banquet type"
          data={data.party_size}
          xKey="banquet_type"
          valueKey="average_party_size"
          barName="Average Party Size"
          margin={{ top: 16, right: 8, left: 0, bottom: 0 }}
          valueFormat="decimal-one"
          tooltipLabel="Average Party Size"
        />
      </section>

      <section className="grid min-w-0 gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-1">
          <DonutChart
            title="Reservations by Location"
            description="Reservations by service location"
            data={data.resv_count_by_locations}
          />
        </div>
        <div className="min-w-0 lg:col-span-2">
          <StackedBarCard
            title="Breakdown by Location"
            description="Share of reservations by the selected segment"
            data={locationMix.data}
            xKey="service_location_name"
            stackKeys={locationMix.stackKeys}
            stackLabels={Object.fromEntries(
              locationMix.stackKeys.map((key) => [key, key])
            )}
            valueMode="percent"
            yDomain={[0, 100]}
            layout="horizontal"
            headerAction={mixControls}
          />
        </div>
      </section>
    </div>
  );
}
