"use client";

import { useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import type { DashboardTab } from "@/components/dashboard/dashboard-sidebar";
import DashboardSidebar from "@/components/dashboard/dashboard-sidebar";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DateRangePreset } from "@/lib/ranges";
import type { MerchantOption } from "@/lib/queries/dashboard-types";

interface DashboardShellProps {
  activeTab: DashboardTab;
  period: DateRangePreset;
  dateRangeLabel: string;
  merchants: MerchantOption[];
  selectedMerchantId: string | null;
  children: ReactNode;
}

function DashboardContentLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading dashboard data"
      className="flex flex-col gap-6"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-lg bg-muted"
          />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-80 animate-pulse rounded-lg bg-muted" />
        <div className="h-80 animate-pulse rounded-lg bg-muted" />
        <div className="h-80 animate-pulse rounded-lg bg-muted lg:col-span-2" />
      </div>
      <span className="sr-only">Loading dashboard data…</span>
    </div>
  );
}

const tabLabels: Record<DashboardTab, string> = {
  overview: "Overview",
  reservations: "Reservations",
  cancellation: "Cancellation",
  customers: "Customers",
};

const periodGroups: {
  label: string;
  options: { value: DateRangePreset; label: string }[];
}[] = [
  {
    label: "Current",
    options: [
      { value: "week", label: "Current week" },
      { value: "month", label: "Current month" },
      { value: "quarter", label: "Current quarter" },
      { value: "year", label: "Current year" },
    ],
  },
  {
    label: "Last",
    options: [
      { value: "last-week", label: "Last week" },
      { value: "last-month", label: "Last month" },
      { value: "last-quarter", label: "Last quarter" },
      { value: "last-year", label: "Last year" },
    ],
  },
];
const periodOptions = periodGroups.flatMap(({ options }) => options);

export default function DashboardShell({
  activeTab,
  period,
  dateRangeLabel,
  merchants,
  selectedMerchantId,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function navigate(href: string) {
    startTransition(() => router.push(href, { scroll: false }));
  }

  function handlePeriodSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    new FormData(event.currentTarget).forEach((value, key) => {
      if (typeof value === "string") {
        params.set(key, value);
      }
    });
    if (selectedMerchantId) {
      params.set("merchant_id", selectedMerchantId);
    }
    navigate(`/?${params.toString()}`);
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background lg:flex-row">
      <DashboardSidebar
        activeTab={activeTab}
        period={period}
        merchants={merchants}
        selectedMerchantId={selectedMerchantId}
        onNavigate={navigate}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 flex-col gap-4 border-b border-border px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {tabLabels[activeTab]}
          </h1>
          <div className="flex flex-col gap-1 sm:items-end">
            <form
              onSubmit={handlePeriodSubmit}
              className="flex flex-wrap items-center gap-2"
            >
              <input type="hidden" name="tab" value={activeTab} />
              <span className="text-sm font-medium text-muted-foreground">
                Date range
              </span>
              <Select
                name="period"
                defaultValue={period}
                items={periodOptions}
              >
                <SelectTrigger
                  id="dashboard-period"
                  aria-label="Date range"
                  className="min-w-40"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {periodGroups.map(({ label, options }) => (
                    <SelectGroup key={label}>
                      <SelectLabel>{label}</SelectLabel>
                      {options.map(({ value, label: optionLabel }) => (
                        <SelectItem
                          key={value}
                          value={value}
                          className="focus:bg-muted focus:text-foreground focus:**:text-foreground"
                        >
                          {optionLabel}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
              <Button type="submit" variant="default">
                Apply
              </Button>
            </form>
            <p className="text-xs text-muted-foreground">
              {dateRangeLabel}
            </p>
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 p-5 sm:p-8">
            {isPending ? <DashboardContentLoading /> : children}
          </div>
        </main>
      </div>
    </div>
  );
}
