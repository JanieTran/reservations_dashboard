import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import type { DashboardTab } from "@/components/dashboard/dashboard-sidebar";
import {
  getDashboardData,
  getMerchants,
  type DashboardData,
  type MerchantOption,
} from "@/lib/queries/dashboard";
import {
  getDateRange,
  isDateRangePreset,
  toDateKey,
  type DateRangePreset,
} from "@/lib/ranges";
import { getSession } from "@/lib/session";

interface DashboardPageProps {
  searchParams: Promise<{ tab?: string; period?: string; merchant_id?: string }>;
}

function isDashboardTab(value: string | undefined): value is DashboardTab {
  return (
    value === "overview" ||
    value === "reservations" ||
    value === "cancellation" ||
    value === "customers"
  );
}

function formatDateRange(start: Date, end: Date): string {
  const formatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

  return formatter.formatRange(
    new Date(`${toDateKey(start)}T00:00:00.000Z`),
    new Date(`${toDateKey(end)}T00:00:00.000Z`)
  );
}

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const params = await searchParams;
  const requestedTab = params.tab;
  const activeTab: DashboardTab = isDashboardTab(requestedTab)
    ? requestedTab
    : "overview";
  const period: DateRangePreset = isDateRangePreset(params.period)
    ? params.period
    : "month";
  const dateRange = getDateRange(period);

  let merchants: MerchantOption[] = [];
  let selectedMerchantId: string | null = null;
  let dashboard: DashboardData | null = null;
  try {
    merchants = await getMerchants();
    selectedMerchantId =
      merchants.find((merchant) => merchant.merchant_id === params.merchant_id)
        ?.merchant_id ??
      merchants.find((merchant) => merchant.merchant_name === "Zumstart")
        ?.merchant_id ??
      merchants[0]?.merchant_id ??
      null;

    if (selectedMerchantId) {
      dashboard = await getDashboardData(dateRange, selectedMerchantId);
    }
  } catch {
    dashboard = null;
  }

  return (
    <DashboardShell
      activeTab={activeTab}
      period={period}
      dateRangeLabel={`${formatDateRange(dateRange.currentStart, dateRange.currentEnd)} · Compared with ${formatDateRange(dateRange.previousStart, dateRange.previousEnd)}`}
      merchants={merchants}
      selectedMerchantId={selectedMerchantId}
      dashboard={dashboard}
    />
  );
}
