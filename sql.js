/* FuelWise backend: the SELECTs that shape database rows exactly the way the front end expects.
   Numbers are cast to float8 so JSON carries real numbers (pg returns numeric as text),
   and dates are formatted in SQL so there is no time zone surprise. */
'use strict';

const VEHICLES = `
  SELECT id::text AS id, plate_no AS plate, name, type::text AS type,
         fuel_type::text AS fuel, is_active AS active
    FROM vehicles`;

const TRANSACTIONS = `
  SELECT t.id::text AS id, t.id::int AS seq,
         to_char(t.txn_date, 'YYYY-MM-DD') AS date,
         t.vehicle_id::text AS "vehicleId", t.fuel_type::text AS "fuelType",
         t.liters::float8 AS liters, t.price_per_liter::float8 AS price,
         t.total_cost::float8 AS total, t.odometer_km AS odometer,
         coalesce(t.reference_no, '') AS ref, coalesce(t.notes, '') AS notes,
         t.recorded_by::text AS by, coalesce(u.full_name, 'Unknown') AS "byName"
    FROM fuel_transactions t LEFT JOIN users u ON u.id = t.recorded_by`;

const SCENARIOS = `
  SELECT id::text AS id, name, current_price::float8 AS cur,
         scenario_price::float8 AS sc, monthly_liters::float8 AS lit
    FROM scenarios`;

const EXPORTS = `
  SELECT x.id::text AS id, coalesce(x.filters->>'title', x.report::text) AS name,
         x.period_label AS period, coalesce(u.full_name, '') AS "by",
         x.format AS fmt, to_char(x.exported_at, 'YYYY-MM-DD') AS at
    FROM report_exports x LEFT JOIN users u ON u.id = x.exported_by`;

const USERS = `
  SELECT id::text AS id, full_name AS name, email::text AS email,
         role::text AS role, is_active AS active
    FROM users`;

module.exports = { VEHICLES, TRANSACTIONS, SCENARIOS, EXPORTS, USERS };
