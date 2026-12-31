import BarChartCard from "@/components/charts/bar-chart-card";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DashboardData } from "@/lib/queries/dashboard";

interface CancellationTabProps {
  data: DashboardData;
}

export default function CancellationTab({ data }: CancellationTabProps) {
  const overallCancellationRate = data.kpi.current.cancellation_rate;
  const averageRateLine = {
    value: overallCancellationRate,
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Overall cancellation + no-show rate</CardDescription>
          <CardTitle className="text-3xl">
            {overallCancellationRate.toFixed(1)}%
          </CardTitle>
        </CardHeader>
      </Card>

      <section className="grid min-w-0 gap-4 lg:grid-cols-2">
        <BarChartCard
          title="By Locations"
          description="Cancellation + no-show rate by service locations"
          data={data.cancel_by_location}
          xKey="label"
          valueKey="cancel_rate"
          barName="Cancellation rate"
          valueFormat="percent"
          tooltipLabel="Cancellation rate"
          layout="horizontal"
          referenceLine={averageRateLine}
        />
        <BarChartCard
          title="Cancellation Reasons"
          description="Count of cancellation and no-show reasons"
          data={data.cancel_reasons_count}
          xKey="label"
          valueKey="reservations"
          barName="Cancellations"
          tooltipLabel="Cancellations"
          layout="horizontal"
        />
      </section>

      <section className="grid min-w-0 gap-4 lg:grid-cols-7">
        <BarChartCard
          title="By Event Type"
          description="Cancellation + no-show rate by event type"
          data={data.cancel_by_event_type}
          xKey="label"
          valueKey="cancel_rate"
          barName="Cancellation rate"
          valueFormat="percent"
          tooltipLabel="Cancellation rate"
          referenceLine={averageRateLine}
          className="lg:col-span-2"
        />
        <BarChartCard
          title="By Banquet Type"
          description="Cancellation + no-show rate by banquet type"
          data={data.cancel_by_banquet_type}
          xKey="label"
          valueKey="cancel_rate"
          barName="Cancellation rate"
          valueFormat="percent"
          tooltipLabel="Cancellation rate"
          referenceLine={averageRateLine}
          className="lg:col-span-2"
        />
        <BarChartCard
          title="By Channels"
          description="Cancellation + no-show rate by booking sources"
          data={data.cancel_by_channel}
          xKey="label"
          valueKey="cancel_rate"
          barName="Cancellation rate"
          valueFormat="percent"
          tooltipLabel="Cancellation rate"
          referenceLine={averageRateLine}
          className="lg:col-span-3"
        />
      </section>
    </div>
  );
}
