import type { QueryResultRow } from "pg";

import { query } from "@/lib/db";
import { toDateKey, type DateRange } from "@/lib/ranges";

import {
  breakdownFromRows,
  bookingChannelRatesFromRows,
  bookingCustomerGenderFromRows,
  breakdownByLocationMixFromRows,
  cancelRatesFromRows,
  cancelReasonsCountFromRows,
  customerNationalityFromRows,
  customerTypeByChannelFromRows,
  customerTypeByLocationFromRows,
  dailyFromRows,
  eventTypeByLocationFromRows,
  heatmapFromRows,
  kpisFromRows,
  partySizeFromRows,
  resvCountByLocationFromRows,
  tableUtilisationHeatmapFromRows,
} from "./dashboard-parsers";
import type {
  DashboardData,
  DashboardQueryRow,
  MerchantOption,
} from "./dashboard-types";

export type { DashboardData, MerchantOption } from "./dashboard-types";

type MerchantQueryRow = QueryResultRow & MerchantOption;

export async function getMerchants(): Promise<MerchantOption[]> {
  const result = await query<MerchantQueryRow>(`
    SELECT
      id::text AS merchant_id,
      name AS merchant_name
    FROM public.merchants
    WHERE status = 'active'
    ORDER BY name
  `);

  return result.rows;
}

// ---- query ----

const DASHBOARD_SQL = `
WITH filtered_bookings AS (
  SELECT
    BK.id
    ,BK.status
    ,BK.number_of_people
    ,BK.inserted_at
    ,BK.reserved_at
    ,BK.completed_at
    ,BK.dine_in_type
    ,BK.event_type
    ,BK.banquet_type
    ,BK.booking_channel
    ,BK.merchant_id
    ,BK.service_location_id
    ,BK.cancelled_reason
    ,BK.customer_id
    ,BK.guest_fullname
    ,CASE
      WHEN SL.name ILIKE '%wynnley%' THEN 1
      ELSE CEIL(BK.number_of_people / 4.0)
    END AS estimated_tables
  FROM public.bookings AS BK
  LEFT JOIN public.service_locations AS SL ON BK.service_location_id = SL.id
  WHERE
    BK.is_test = FALSE
    AND DATE(BK.reserved_at + INTERVAL '7 hours') BETWEEN $3 AND $2
    AND BK.merchant_id = $5
)
,location_tables AS (
  SELECT
    SL.id AS service_location_id
    ,COUNT(*) AS total_tables
    ,COUNT(*) * 13.5 AS daily_table_hours  -- 10.30AM to 12AM
  FROM public.tables AS TB
  LEFT JOIN public.service_locations AS SL ON TB.service_location_id = SL.id
  WHERE TB.status = 'active'
  GROUP BY 1
)
,booking_tables_count AS (
  SELECT
    BT.booking_id
    ,COUNT(*) AS number_of_tables
  FROM public.booking_tables AS BT
  INNER JOIN filtered_bookings AS BK ON BT.booking_id = BK.id
  GROUP BY 1
)
,booking_deal_reason AS (
  SELECT DISTINCT ON (DB.booking_id)
    DB.booking_id
    ,DL.lost_reason
  FROM public.deal_bookings AS DB
  INNER JOIN public.deals AS DL ON DB.deal_id = DL.id
  WHERE DL.status = 'lost'
    AND DL.lost_reason IS NOT NULL
    AND TRIM(DL.lost_reason) <> ''
)
,derived_bookings AS (
  SELECT
    BK.status
    ,BK.number_of_people
    ,BK.inserted_at + INTERVAL '7 hours' AS inserted_at
    ,BK.reserved_at + INTERVAL '7 hours' AS reserved_at
    ,BK.completed_at + INTERVAL '7 hours' AS completed_at
    ,COALESCE(INITCAP(REPLACE(BK.dine_in_type, '_', ' ')), 'Booking') AS dine_in_type
    ,INITCAP(REPLACE(BK.event_type, '_', ' ')) AS event_type
    ,INITCAP(REPLACE(BK.banquet_type, '_', ' ')) AS banquet_type
    ,EXTRACT(ISODOW FROM BK.reserved_at + INTERVAL '7 hours') AS weekday
    ,CONCAT(EXTRACT(ISODOW FROM BK.reserved_at + INTERVAL '7 hours'), ' - ', LEFT(TO_CHAR(BK.reserved_at + INTERVAL '7 hours', 'Day'), 3)) AS weekday_char
    ,EXTRACT(HOUR FROM BK.reserved_at + INTERVAL '7 hours')   AS hour
    ,INITCAP(BK.booking_channel) AS booking_channel
    ,MC.name AS merchant_name
    ,SL.name AS service_location_name
    ,CASE
      WHEN EXTRACT(EPOCH FROM (BK.reserved_at - BK.inserted_at)) / 86400.0 < 1 THEN '[0] Same day'
      WHEN EXTRACT(EPOCH FROM (BK.reserved_at - BK.inserted_at)) / 86400.0 < 2 THEN '[1] 1 day'
      WHEN EXTRACT(EPOCH FROM (BK.reserved_at - BK.inserted_at)) / 86400.0 < 4 THEN '[2] 2-3 days'
      WHEN EXTRACT(EPOCH FROM (BK.reserved_at - BK.inserted_at)) / 86400.0 < 7 THEN '[3] 1 week'
      WHEN EXTRACT(EPOCH FROM (BK.reserved_at - BK.inserted_at)) / 86400.0 < 30 THEN '[4] 1 month'
      WHEN EXTRACT(EPOCH FROM (BK.reserved_at - BK.inserted_at)) / 86400.0 < 90 THEN '[5] 1 quarter'
      WHEN EXTRACT(EPOCH FROM (BK.reserved_at - BK.inserted_at)) / 86400.0 < 180 THEN '[6] Half year'
      WHEN EXTRACT(EPOCH FROM (BK.reserved_at - BK.inserted_at)) / 86400.0 < 365 THEN '[7] 1 year'
      ELSE '[8] - More than 1 year'
    END AS lead_time
    ,CASE
      WHEN BK.status = 'cancelled' THEN 1
      ELSE 0
    END AS is_cancelled
    ,CASE
      WHEN BK.status = 'no_show' THEN 1
      ELSE 0
    END AS is_no_show
    ,CASE
      WHEN BK.status IN ('cancelled', 'no_show') THEN 1
      ELSE 0
    END AS is_cancelled_or_no_show
    -- Prefer the deal's lost reason (more specific) over the booking's own reason
    ,COALESCE(BDR.lost_reason, BK.cancelled_reason) AS cancelled_reason
    ,CASE
      WHEN BK.customer_id IS NULL THEN 'New'
      ELSE 'Returning'
    END AS customer_type
    ,CASE
      WHEN LOWER(SPLIT_PART(BK.guest_fullname, ' ', 1)) IN ('anh', 'mr', 'mr.', 'a') THEN 'Male'
      WHEN LOWER(SPLIT_PART(BK.guest_fullname, ' ', 1)) IN ('chi', 'chị', 'ms', 'ms.', 'c') THEN 'Female'
      ELSE NULL
    END AS booking_customer_gender
    ,LT.daily_table_hours
    ,COALESCE(BT.number_of_tables, BK.estimated_tables) AS number_of_tables
    ,CASE
      WHEN BK.completed_at < BK.reserved_at THEN 2
      ELSE EXTRACT(
        EPOCH FROM (
          LEAST(
            BK.completed_at + INTERVAL '7 hours',
            DATE_TRUNC('day', BK.reserved_at + INTERVAL '7 hours') + INTERVAL '1 day'
          ) - (BK.reserved_at + INTERVAL '7 hours')
        )
      ) / 3600.0
    END AS occupied_hours
    ,CASE
      WHEN BK.completed_at < BK.reserved_at THEN 2 * COALESCE(BT.number_of_tables, BK.estimated_tables)
      ELSE EXTRACT(
        EPOCH FROM (
          LEAST(
            BK.completed_at + INTERVAL '7 hours',
            DATE_TRUNC('day', BK.reserved_at + INTERVAL '7 hours') + INTERVAL '1 day'
          ) - (BK.reserved_at + INTERVAL '7 hours')
        )
      ) / 3600.0
            * COALESCE(BT.number_of_tables, BK.estimated_tables)
    END AS occupied_table_hours
    ,RR.total_amount - RR.total_tax_amount AS revenue
    ,CASE
      WHEN BK.guest_fullname ~* '[ăâđêôơưáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵđ]' THEN 'Vietnamese'
      WHEN LOWER(SPLIT_PART(BK.guest_fullname, ' ', 1)) IN ('anh', 'chị', 'a', 'c') THEN 'Vietnamese'
      WHEN LENGTH(BK.guest_fullname) > 2 THEN 'Foreigner'
      ELSE NULL
    END AS guest_nationality
    -- Roughly infer KOLs if name contains 'tiktoker'
    ,CASE
      WHEN BK.guest_fullname ~* 'tiktoker' THEN 1
      ELSE 0
    END AS is_kol
    ,CASE
      WHEN BK.guest_fullname !~* 'tiktoker' THEN 1
      ELSE 0
    END AS is_not_kol
    ,CASE
      WHEN DATE(BK.reserved_at + INTERVAL '7 hours')
        BETWEEN $1 AND $2
      THEN 'current'
      WHEN DATE(BK.reserved_at + INTERVAL '7 hours')
        BETWEEN $3 AND $4
      THEN 'previous'
    END AS period
  FROM filtered_bookings AS BK
  LEFT JOIN public.merchants AS MC ON BK.merchant_id = MC.id
  LEFT JOIN public.service_locations AS SL ON BK.service_location_id = SL.id
  LEFT JOIN location_tables AS LT ON BK.service_location_id = LT.service_location_id
  LEFT JOIN booking_tables_count AS BT ON BK.id = BT.booking_id
  LEFT JOIN booking_deal_reason AS BDR ON BK.id = BDR.booking_id
  LEFT JOIN public.restaurant_reports AS RR ON BK.id = RR.booking_id
)
,current_bookings AS (
  SELECT * FROM derived_bookings WHERE period = 'current'
)
,current_reservations AS (
  SELECT * FROM current_bookings WHERE dine_in_type = 'Booking'
)
,daily AS (
  SELECT
    period
    ,DATE(reserved_at) AS date
    ,COUNT(*) AS reservations
    ,SUM(number_of_people) AS guests
  FROM derived_bookings
  GROUP BY 1,2
)
,heatmap AS (
  SELECT
    EXTRACT(ISODOW FROM reserved_at) AS weekday
    ,TO_CHAR(reserved_at, 'Day')      AS weekday_char
    ,EXTRACT(HOUR FROM reserved_at)   AS hour
    ,COUNT(*)                         AS reservations
  FROM current_bookings
  GROUP BY 1, 2, 3
)
,table_utilisation_heatmap AS (
  SELECT
    service_location_name
    ,DATE(reserved_at) AS booking_date
    ,SUM(occupied_table_hours) / NULLIF(MAX(daily_table_hours), 0) * 100 AS table_utilisation_rate
  FROM current_bookings
  GROUP BY 1, 2
)
,kpi AS (
  SELECT
    period
    ,COUNT(*) AS total_bookings
    ,COALESCE(SUM(number_of_people), 0) AS total_guests
    ,ROUND(AVG(number_of_people), 2) AS average_guests
    ,COUNT(*) FILTER (WHERE dine_in_type = 'Booking') AS total_reservations
    ,ROUND(COUNT(*) FILTER (WHERE dine_in_type = 'Booking')::NUMERIC
      / NULLIF(COUNT(*), 0) * 100, 2) AS reservation_rate
    ,COUNT(*) FILTER (WHERE is_cancelled_or_no_show = 1) AS cancelled_reservations
    ,ROUND(AVG(is_cancelled_or_no_show) * 100, 2) AS cancellation_rate
  FROM derived_bookings
  GROUP BY 1
)
,party_size AS (
  SELECT
    COALESCE(banquet_type, 'Dine In') AS banquet_type
    ,ROUND(AVG(number_of_people), 2) AS average_party_size
  FROM current_reservations
  GROUP BY 1
)
,resv_day_of_week AS (
  SELECT
    weekday
    ,LEFT(TO_CHAR(reserved_at, 'Day'), 3) AS weekday_label
    ,COUNT(*) AS reservations
  FROM current_reservations
  GROUP BY 1, 2
)
,resv_lead_time AS (
  SELECT
    SUBSTR(lead_time, 2, 1) AS lead_time_idx
    ,SUBSTR(lead_time, 5) AS lead_time_label
    ,COUNT(*) AS reservations
  FROM current_reservations
  GROUP BY 1, 2
)
,reservations_by_location_mix AS (
  -- Mix per location, long format: one row per (location, dimension, segment).
  -- Each reservation is unpivoted into one row per dimension via LATERAL VALUES,
  -- so current_reservations is scanned once. Shares are computed in the dashboard.
  SELECT
    CR.service_location_name
    ,DIM.dimension
    ,DIM.segment
    ,COUNT(*) AS reservations
  FROM current_reservations AS CR
  CROSS JOIN LATERAL (
    VALUES
      ('booking_channel', CR.booking_channel)
      ,('banquet_type', CR.banquet_type)  -- NULL for non-banquet reservations, dropped below
  ) AS DIM(dimension, segment)
  WHERE DIM.segment IS NOT NULL
    AND TRIM(DIM.segment) <> ''
  GROUP BY 1, 2, 3
)
,reservations_by_segment AS (
  -- Reservation metrics per (dimension, segment), long format: counts (for the location, channel
  -- and banquet type charts), cancellation rate and guests lost.
  -- Each reservation is unpivoted into one row per dimension via LATERAL VALUES,
  -- so current_reservations is scanned once instead of once per dimension.
  SELECT
    DIM.dimension
    ,DIM.segment
    ,COUNT(*) AS reservations
    ,COUNT(*) FILTER (WHERE CR.is_cancelled = 1) AS cancelled
    ,COUNT(*) FILTER (WHERE CR.is_no_show = 1) AS no_show
    ,ROUND(AVG(CR.is_cancelled_or_no_show) * 100, 2) AS cancel_rate
    -- Guests lost = guests on cancelled and no-show reservations
    ,COALESCE(SUM(CR.number_of_people) FILTER (WHERE CR.is_cancelled_or_no_show = 1), 0) AS guests_lost
  FROM current_reservations AS CR
  CROSS JOIN LATERAL (
    VALUES
      ('location', CR.service_location_name)
      ,('booking_channel', CR.booking_channel)
      ,('event_type', CR.event_type)
      ,('banquet_type', CR.banquet_type)
  ) AS DIM(dimension, segment)
  WHERE DIM.segment IS NOT NULL
    AND TRIM(DIM.segment) <> ''
  GROUP BY 1, 2
)
,cancel_reasons_count AS (
  SELECT
    cancelled_reason AS cancel_reason
    ,COUNT(*) AS reservations
  FROM current_reservations
  WHERE cancelled_reason IS NOT NULL
    AND TRIM(cancelled_reason) <> ''
  GROUP BY 1
)
,bookings_profile_by_group AS (
  -- Booking profile per group (location or channel), long format: one row per
  -- (group, profile dimension, segment). Each booking is unpivoted twice via LATERAL VALUES
  -- (grouping x profile attribute), so current_bookings is scanned once. Shares are computed in the dashboard.
  SELECT
    GRP.group_dimension
    ,GRP.group_segment
    ,PRO.dimension
    ,PRO.segment
    ,COUNT(*) AS bookings
  FROM current_bookings AS CB
  CROSS JOIN LATERAL (
    VALUES
      ('location', CB.service_location_name)
      ,('booking_channel', CB.booking_channel)
  ) AS GRP(group_dimension, group_segment)
  CROSS JOIN LATERAL (
    VALUES
      ('event_type', CB.event_type)
      ,('customer_type', CB.customer_type)
      ,('guest_nationality', CB.guest_nationality)
      ,('booking_customer_gender', CB.booking_customer_gender)
  ) AS PRO(dimension, segment)
  WHERE GRP.group_segment IS NOT NULL
    AND TRIM(GRP.group_segment) <> ''
    AND PRO.segment IS NOT NULL
    AND TRIM(PRO.segment) <> ''
  GROUP BY 1, 2, 3, 4
)
,dashboard_data AS (
  -- Gathers every CTE above into one row of JSON, one column per dashboard block.
  -- To debug a CTE, point the final SELECT at it directly.
  SELECT
    (SELECT json_agg(kpi) FROM kpi) AS kpi
    ,(SELECT json_agg(daily ORDER BY date) FROM daily) AS daily
    ,(SELECT json_agg(heatmap ORDER BY weekday, hour) FROM heatmap) AS heatmap
    ,(SELECT json_agg(table_utilisation_heatmap ORDER BY booking_date) FROM table_utilisation_heatmap) AS table_utilisation_heatmap
    ,(SELECT json_agg(party_size ORDER BY average_party_size) FROM party_size) AS party_size
    ,(SELECT json_agg(resv_day_of_week ORDER BY weekday) FROM resv_day_of_week) AS resv_day_of_week
    ,(SELECT json_agg(resv_lead_time ORDER BY lead_time_idx) FROM resv_lead_time) AS resv_lead_time
    ,(SELECT json_agg(reservations_by_location_mix ORDER BY service_location_name, dimension, reservations DESC) FROM reservations_by_location_mix) AS reservations_by_location_mix
    ,(SELECT json_agg(reservations_by_segment ORDER BY dimension, reservations DESC) FROM reservations_by_segment) AS reservations_by_segment
    ,(SELECT json_agg(bookings_profile_by_group ORDER BY group_dimension, group_segment, dimension, bookings DESC) FROM bookings_profile_by_group) AS bookings_profile_by_group
    ,(SELECT json_agg(cancel_reasons_count ORDER BY reservations DESC) FROM cancel_reasons_count) AS cancel_reasons_count
)
SELECT *
FROM dashboard_data;
`

// ---- public api ----

/**
 * Fetches all dashboard sections (KPI summary, daily trend, heatmap, party
 * size distribution, booking-channel status rates, and the booking channel /
 * customer type / gender breakdowns) in a single query and returns them as
 * typed data. Missing sections are returned as empty/zeroed fallbacks.
 */
export async function getDashboardData(
  range: DateRange,
  merchantId: string
): Promise<DashboardData> {
  // The range ends are the inclusive last days of each period, matching the
  // SQL's inclusive BETWEEN.
  const row = (
    await query<DashboardQueryRow & QueryResultRow>(DASHBOARD_SQL, [
      toDateKey(range.currentStart),
      toDateKey(range.currentEnd),
      toDateKey(range.previousStart),
      toDateKey(range.previousEnd),
      merchantId,
    ])
  ).rows[0];

  const locationMix = row?.reservations_by_location_mix ?? [];
  const segmentMetrics = row?.reservations_by_segment ?? [];
  const profile = row?.bookings_profile_by_group ?? [];

  return {
    kpi: kpisFromRows(row?.kpi ?? []),
    daily: dailyFromRows(row?.daily ?? []),
    heatmap: heatmapFromRows(row?.heatmap ?? []),
    table_utilisation_heatmap: tableUtilisationHeatmapFromRows(
      row?.table_utilisation_heatmap ?? [],
      range.currentStart,
      range.currentEnd
    ),
    event_type_by_location: eventTypeByLocationFromRows(profile),
    resv_count_by_locations: resvCountByLocationFromRows(segmentMetrics),
    party_size: partySizeFromRows(row?.party_size ?? []),
    booking_channel: breakdownByLocationMixFromRows(
      locationMix,
      "booking_channel"
    ),
    banquet_type: breakdownByLocationMixFromRows(locationMix, "banquet_type"),
    resv_day_of_week: breakdownFromRows(
      row?.resv_day_of_week ?? [],
      "weekday_label"
    ),
    resv_lead_time: breakdownFromRows(
      row?.resv_lead_time ?? [],
      "lead_time_label"
    ),
    cancel_by_location: cancelRatesFromRows(segmentMetrics, "location"),
    cancel_by_channel: cancelRatesFromRows(segmentMetrics, "booking_channel"),
    cancel_by_event_type: cancelRatesFromRows(segmentMetrics, "event_type"),
    cancel_by_banquet_type: cancelRatesFromRows(segmentMetrics, "banquet_type"),
    cancel_reasons_count: cancelReasonsCountFromRows(
      row?.cancel_reasons_count ?? []
    ),
    booking_channel_rate: bookingChannelRatesFromRows(segmentMetrics),
    customer_type: customerTypeByLocationFromRows(profile),
    customer_type_by_channel: customerTypeByChannelFromRows(profile),
    customer_nationality: customerNationalityFromRows(profile),
    booking_customer_gender: bookingCustomerGenderFromRows(profile),
  };
}
