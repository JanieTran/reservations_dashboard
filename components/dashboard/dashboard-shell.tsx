"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { Menu } from "lucide-react";

import type { DashboardTab } from "@/components/dashboard/dashboard-sidebar";
import DashboardSidebar from "@/components/dashboard/dashboard-sidebar";
import CancellationTab from "@/components/dashboard/cancellation-tab";
import CustomersTab from "@/components/dashboard/customers-tab";
import OverviewTab from "@/components/dashboard/overview-tab";
import ReservationsTab from "@/components/dashboard/reservations-tab";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import type {
  DashboardData,
  MerchantOption,
} from "@/lib/queries/dashboard-types";

interface DashboardShellProps {
  activeTab: DashboardTab;
  period: DateRangePreset;
  dateRangeLabel: string;
  merchants: MerchantOption[];
  selectedMerchantId: string | null;
  dashboard: DashboardData | null;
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
  dashboard,
}: DashboardShellProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedTab, setSelectedTab] = useState(activeTab);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);

  function navigate(href: string) {
    startTransition(() => router.push(href, { scroll: false }));
  }

  function changeTab(tab: DashboardTab) {
    setSelectedTab(tab);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", tab);
    window.history.pushState(null, "", `/?${params.toString()}`);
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
    params.set("tab", selectedTab);
    navigate(`/?${params.toString()}`);
  }

  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const menuButton = mobileMenuButtonRef.current;
    const focusableElements = () =>
      mobileMenuRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
    focusableElements()?.[0]?.focus();

    function handleMenuKeydown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
        return;
      }
      if (event.key !== "Tab") return;

      const elements = focusableElements();
      if (!elements?.length) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleMenuKeydown);
    return () => {
      window.removeEventListener("keydown", handleMenuKeydown);
      menuButton?.focus();
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    function syncTabFromUrl() {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (
        tab === "overview" ||
        tab === "reservations" ||
        tab === "cancellation" ||
        tab === "customers"
      ) {
        setSelectedTab(tab);
      }
    }

    window.addEventListener("popstate", syncTabFromUrl);
    return () => window.removeEventListener("popstate", syncTabFromUrl);
  }, []);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background lg:flex-row">
      <DashboardSidebar
        className="hidden lg:flex"
        activeTab={selectedTab}
        period={period}
        merchants={merchants}
        selectedMerchantId={selectedMerchantId}
        onTabChange={changeTab}
        onNavigate={navigate}
      />
      {isMobileMenuOpen && (
        <div ref={mobileMenuRef} className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            tabIndex={-1}
            aria-label="Close dashboard menu"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <DashboardSidebar
            isMobileDrawer
            activeTab={selectedTab}
            period={period}
            merchants={merchants}
            selectedMerchantId={selectedMerchantId}
            onTabChange={(tab) => {
              changeTab(tab);
              setIsMobileMenuOpen(false);
            }}
            onNavigate={navigate}
            onClose={() => setIsMobileMenuOpen(false)}
          />
        </div>
      )}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 flex-col gap-2 border-b border-border px-3 py-2 sm:gap-4 sm:px-8 sm:py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-h-9 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              ref={mobileMenuButtonRef}
              aria-label="Open dashboard menu"
              aria-expanded={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <Menu aria-hidden="true" />
            </Button>
            <h1 className="text-lg font-bold tracking-tight sm:text-2xl">
              {tabLabels[selectedTab]}
            </h1>
          </div>
          <div className="flex flex-col gap-1 sm:items-end">
            <form
              onSubmit={handlePeriodSubmit}
              className="flex items-center gap-2"
            >
              <input type="hidden" name="tab" value={selectedTab} />
              <span className="hidden text-sm font-medium text-muted-foreground sm:inline">
                Date range
              </span>
              <Select
                key={period}
                name="period"
                defaultValue={period}
                items={periodOptions}
              >
                <SelectTrigger
                  id="dashboard-period"
                  aria-label="Date range"
                  className="min-w-0 w-44 sm:min-w-40"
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
              <Button type="submit" variant="default" className="h-8 px-3">
                <span className="sm:hidden">Go</span>
                <span className="hidden sm:inline">Apply</span>
              </Button>
            </form>
            <p className="hidden text-xs text-muted-foreground sm:block">
              {dateRangeLabel}
            </p>
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 p-5 sm:p-8">
            {isPending ? (
              <DashboardContentLoading />
            ) : dashboard ? (
              selectedTab === "overview" ? (
                <OverviewTab data={dashboard} />
              ) : selectedTab === "reservations" ? (
                <ReservationsTab data={dashboard} />
              ) : selectedTab === "cancellation" ? (
                <CancellationTab data={dashboard} />
              ) : (
                <CustomersTab data={dashboard} />
              )
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Unable to load dashboard data</CardTitle>
                  <CardDescription>
                    Could not connect to the database. Check that DATABASE_HOST
                    and DATABASE_NAME are set, then try again.
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  The KPI summary will appear here once the connection
                  succeeds.
                </CardContent>
              </Card>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
