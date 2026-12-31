import { toDateKey } from "@/lib/ranges";

import type {
  BookingChannelRatePoint,
  BookingsProfileByGroupRow,
  BreakdownPoint,
  CancelRatePoint,
  CancelReasonsCountRow,
  CustomerProfileByGroupPoint,
  DailyPoint,
  DailyRow,
  EventTypeByLocationPoint,
  HeatmapPoint,
  HeatmapRow,
  KpiData,
  KpiPeriod,
  KpiRow,
  PartySizePoint,
  PartySizeRow,
  ReservationsByLocationMixRow,
  ReservationsByLocationMixPoint,
  ReservationsBySegmentRow,
  TableUtilisationHeatmapData,
  TableUtilisationRow,
} from "./dashboard-types";

function toNumber(value: number | string | null | undefined): number {
  return Number(value ?? 0);
}

function roundPercent(numerator: number, denominator: number): number {
  if (denominator === 0) return 0;
  return Math.round((numerator / denominator) * 10000) / 100;
}

export function dailyFromRows(rows: DailyRow[]): DailyPoint[] {
  const currentRows = rows
    .filter((row) => row.period === "current")
    .sort((a, b) => a.date.localeCompare(b.date));
  const previousRows = rows
    .filter((row) => row.period === "previous")
    .sort((a, b) => a.date.localeCompare(b.date));

  return currentRows.map((row, index) => {
    const previousRow = previousRows[index] ?? {
      date: row.date,
      reservations: "0",
      guests: "0",
    };

    return {
      date: row.date,
      currentBookings: toNumber(row.reservations),
      previousBookings: toNumber(previousRow.reservations),
      currentGuests: toNumber(row.guests),
      previousGuests: toNumber(previousRow.guests),
    };
  });
}

export function heatmapFromRows(rows: HeatmapRow[]): HeatmapPoint[] {
  return rows.map((row) => ({
    weekday: toNumber(row.weekday),
    weekday_char: row.weekday_char,
    hour: toNumber(row.hour),
    reservations: toNumber(row.reservations),
  }));
}

export function tableUtilisationHeatmapFromRows(
  rows: TableUtilisationRow[],
  startDate: Date,
  endDate: Date
): TableUtilisationHeatmapData {
  const dates: string[] = [];
  const dateCursor = new Date(startDate);
  dateCursor.setHours(0, 0, 0, 0);
  const lastDate = new Date(endDate);
  lastDate.setHours(0, 0, 0, 0);

  while (dateCursor <= lastDate) {
    dates.push(toDateKey(dateCursor));
    dateCursor.setDate(dateCursor.getDate() + 1);
  }

  const ratesByLocation = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const locationName = String(row.service_location_name ?? "Unknown");
    let ratesByDate = ratesByLocation.get(locationName);
    if (!ratesByDate) {
      ratesByDate = new Map();
      ratesByLocation.set(locationName, ratesByDate);
    }
    ratesByDate.set(
      String(row.booking_date).slice(0, 10),
      toNumber(row.table_utilisation_rate)
    );
  }

  const locations = [...ratesByLocation.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([service_location_name, ratesByDate]) => ({
      service_location_name,
      utilisation_rates: dates.map((date) => ratesByDate.get(date) ?? 0),
    }));

  return { dates, locations };
}

export function eventTypeByLocationFromRows(
  rows: BookingsProfileByGroupRow[]
): EventTypeByLocationPoint[] {
  const counts = new Map<string, Map<string, number>>();

  for (const row of rows) {
    if (row.group_dimension !== "location" || row.dimension !== "event_type")
      continue;

    const location = String(row.group_segment ?? "Unknown");
    const segment = String(row.segment ?? "Unknown");
    const locationCounts = counts.get(location) ?? new Map<string, number>();
    locationCounts.set(segment, toNumber(row.bookings));
    counts.set(location, locationCounts);
  }

  return [...counts.entries()].map(
    ([service_location_name, locationCounts]) => {
      const banquet_count = locationCounts.get("Banquet") ?? 0;
      const dine_in_count = locationCounts.get("Dine In") ?? 0;
      const total_bookings = [...locationCounts.values()].reduce(
        (sum, count) => sum + count,
        0
      );

      return {
        service_location_name,
        total_bookings,
        banquet_count,
        dine_in_count,
        banquet_rate: roundPercent(banquet_count, total_bookings),
        dine_in_rate: roundPercent(dine_in_count, total_bookings),
      };
    }
  );
}

function zeroedPeriod(period: "current" | "previous"): KpiPeriod {
  return {
    period,
    total_bookings: 0,
    total_guests: 0,
    average_guests: 0,
    reservation_rate: 0,
    cancelled_reservations: 0,
    cancellation_rate: 0,
  };
}

function toKpiPeriod(row: KpiRow): KpiPeriod {
  return {
    period: row.period,
    total_bookings: toNumber(row.total_bookings),
    total_guests: toNumber(row.total_guests),
    average_guests: toNumber(row.average_guests ?? 0),
    reservation_rate: toNumber(row.reservation_rate),
    cancelled_reservations: toNumber(row.cancelled_reservations),
    cancellation_rate: toNumber(row.cancellation_rate),
  };
}

export function kpisFromRows(rows: KpiRow[]): KpiData {
  const currentRow = rows.find((row) => row.period === "current");
  const previousRow = rows.find((row) => row.period === "previous");

  return {
    current: currentRow ? toKpiPeriod(currentRow) : zeroedPeriod("current"),
    previous: previousRow ? toKpiPeriod(previousRow) : zeroedPeriod("previous"),
  };
}

export function partySizeFromRows(rows: PartySizeRow[]): PartySizePoint[] {
  return rows.map((row) => ({
    banquet_type: row.banquet_type ?? "Unknown",
    average_party_size: toNumber(row.average_party_size),
  }));
}

export function reservationsCountFromRows(
  rows: ReservationsBySegmentRow[],
  dimension: "location" | "booking_channel" | "banquet_type"
): BreakdownPoint[] {
  return rows
    .filter((row) => row.dimension === dimension)
    .map((row) => ({
      label: String(row.segment ?? "Unknown"),
      reservations: toNumber(row.reservations),
    }))
    .sort((left, right) => right.reservations - left.reservations);
}

export function reservationsByLocationMixFromRows(
  rows: ReservationsByLocationMixRow[]
): ReservationsByLocationMixPoint[] {
  const grouped = new Map<
    string,
    {
      service_location_name: string;
      dimension: ReservationsByLocationMixPoint["dimension"];
      segment: string;
      segment_order: number | null;
      reservations: number;
    }[]
  >();

  for (const row of rows) {
    const service_location_name = String(
      row.service_location_name ?? "Unknown"
    );
    const segment = String(row.segment ?? "Unknown");
    const key = `${row.dimension}:${service_location_name}`;
    const locationRows = grouped.get(key) ?? [];
    locationRows.push({
      service_location_name,
      dimension: row.dimension,
      segment,
      segment_order:
        row.segment_order == null ? null : toNumber(row.segment_order),
      reservations: toNumber(row.reservations),
    });
    grouped.set(key, locationRows);
  }

  return [...grouped.values()].flatMap((locationRows) => {
    const total = locationRows.reduce((sum, row) => sum + row.reservations, 0);
    return locationRows
      .map((row) => ({
        ...row,
        rate: roundPercent(row.reservations, total),
      }))
      .sort((left, right) => {
        if (left.segment_order !== null && right.segment_order !== null) {
          return left.segment_order - right.segment_order;
        }
        return left.segment.localeCompare(right.segment);
      });
  });
}

export function bookingChannelRatesFromRows(
  rows: ReservationsBySegmentRow[]
): BookingChannelRatePoint[] {
  return rows
    .filter((row) => row.dimension === "booking_channel")
    .map((row) => ({
      booking_channel: String(row.segment ?? "Unknown"),
      cancel_or_no_show_rate: toNumber(row.cancel_rate),
    }));
}

export function cancelRatesFromRows(
  rows: ReservationsBySegmentRow[],
  dimension: "location" | "booking_channel" | "event_type" | "banquet_type"
): CancelRatePoint[] {
  return rows
    .filter((row) => row.dimension === dimension)
    .map((row) => ({
      label: String(row.segment ?? "Unknown"),
      cancel_rate: toNumber(row.cancel_rate),
    }))
    .sort((a, b) => b.cancel_rate - a.cancel_rate);
}

export function cancelReasonsCountFromRows(
  rows: CancelReasonsCountRow[]
): BreakdownPoint[] {
  return rows.map((row) => ({
    label: String(row.cancel_reason ?? "Unknown"),
    reservations: toNumber(row.reservations),
  }));
}

type ProfileCounts = Record<string, number>;

function profileCountsByGroup(
  rows: BookingsProfileByGroupRow[],
  groupDimension: "location" | "booking_channel",
  profileDimension:
    | "event_type"
    | "customer_type"
    | "guest_nationality"
    | "booking_customer_gender"
): Map<string, ProfileCounts> {
  const counts = new Map<string, ProfileCounts>();

  for (const row of rows) {
    if (
      row.group_dimension !== groupDimension ||
      row.dimension !== profileDimension
    )
      continue;

    const group = String(row.group_segment ?? "Unknown");
    const segment = String(row.segment ?? "Unknown");
    const groupCounts = counts.get(group) ?? {};
    groupCounts[segment] = toNumber(row.bookings);
    counts.set(group, groupCounts);
  }

  return counts;
}

export function customerProfileByGroupFromRows(
  rows: BookingsProfileByGroupRow[]
): CustomerProfileByGroupPoint[] {
  const dimensions = [
    "customer_type",
    "guest_nationality",
    "booking_customer_gender",
  ] as const;
  const profiles = new Map<
    string,
    {
      group_dimension: CustomerProfileByGroupPoint["group_dimension"];
      group_segment: string;
      customer_type: ProfileCounts;
      guest_nationality: ProfileCounts;
      booking_customer_gender: ProfileCounts;
    }
  >();

  for (const dimension of dimensions) {
    const counts = profileCountsByGroup(rows, "location", dimension);
    const channelCounts = profileCountsByGroup(
      rows,
      "booking_channel",
      dimension
    );

    for (const [group_segment, values] of counts) {
      const key = `location:${group_segment}`;
      const profile = profiles.get(key) ?? {
        group_dimension: "location",
        group_segment,
        customer_type: {},
        guest_nationality: {},
        booking_customer_gender: {},
      };
      profile[dimension] = values;
      profiles.set(key, profile);
    }
    for (const [group_segment, values] of channelCounts) {
      const key = `booking_channel:${group_segment}`;
      const profile = profiles.get(key) ?? {
        group_dimension: "booking_channel",
        group_segment,
        customer_type: {},
        guest_nationality: {},
        booking_customer_gender: {},
      };
      profile[dimension] = values;
      profiles.set(key, profile);
    }
  }

  return [...profiles.values()].map((profile) => {
    const new_count = profile.customer_type.New ?? 0;
    const returning_count = profile.customer_type.Returning ?? 0;
    const vietnamese_count = profile.guest_nationality.Vietnamese ?? 0;
    const foreigner_count = profile.guest_nationality.Foreigner ?? 0;
    const female_count = profile.booking_customer_gender.Female ?? 0;
    const male_count = profile.booking_customer_gender.Male ?? 0;

    return {
      group_dimension: profile.group_dimension,
      group_segment: profile.group_segment,
      new_count,
      returning_count,
      vietnamese_count,
      foreigner_count,
      male_count,
      female_count,
      returning_rate: roundPercent(
        returning_count,
        new_count + returning_count
      ),
      vietnamese_rate: roundPercent(
        vietnamese_count,
        vietnamese_count + foreigner_count
      ),
      foreigner_rate: roundPercent(
        foreigner_count,
        vietnamese_count + foreigner_count
      ),
      male_rate: roundPercent(male_count, male_count + female_count),
      female_rate: roundPercent(female_count, male_count + female_count),
    };
  });
}
