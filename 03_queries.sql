-- =====================================================================
-- FuelWise: the queries behind each screen (reference for the backend)
-- $1, $2 ... are bind parameters. Always pass user input as parameters,
-- never by string concatenation.
-- =====================================================================

-- 1. LOGIN -----------------------------------------------------------
-- Returns the user when the password matches; the app then starts a session.
SELECT id, full_name, role
  FROM users
 WHERE email = $1                                   -- citext: case-insensitive
   AND is_active
   AND password_hash = crypt($2, password_hash);
UPDATE users SET last_login_at = now() WHERE id = $1;

-- 2. DASHBOARD -------------------------------------------------------
-- Tiles for the selected month ($1 = first day of month, e.g. '2026-10-01')
SELECT total_cost, liters, avg_price_per_liter, vehicles_fueled,
       cost_change_pct, liters_change_pct
  FROM v_monthly_totals WHERE month = $1;
SELECT count(*) AS active_vehicles, (SELECT count(*) FROM vehicles) AS registered
  FROM vehicles WHERE is_active;
-- Trend chart: six months ending at the selected month
SELECT month, total_cost FROM v_monthly_totals
 WHERE month BETWEEN ($1::date - interval '5 months') AND $1 ORDER BY month;
-- Quick insight: highest-consumption vehicle that month
SELECT name, liters FROM v_vehicle_monthly WHERE month = $1 ORDER BY liters DESC LIMIT 1;
-- Recent transactions
SELECT t.txn_date, v.plate_no, v.name, t.fuel_type, t.liters, t.total_cost
  FROM fuel_transactions t JOIN vehicles v ON v.id = t.vehicle_id
 ORDER BY t.txn_date DESC, t.id DESC LIMIT 5;

-- 3. VEHICLES --------------------------------------------------------
-- List with search / filters / paging ($1 search text or NULL, $2 type or NULL,
-- $3 active flag or NULL, $4 limit, $5 offset)
SELECT id, plate_no, name, type, fuel_type, is_active, count(*) OVER () AS total_rows
  FROM vehicles
 WHERE ($1::text IS NULL OR plate_no ILIKE '%' || $1 || '%' OR name ILIKE '%' || $1 || '%')
   AND ($2::vehicle_type IS NULL OR type = $2)
   AND ($3::boolean IS NULL OR is_active = $3)
 ORDER BY plate_no LIMIT $4 OFFSET $5;
INSERT INTO vehicles (plate_no, name, type, fuel_type) VALUES ($1, $2, $3, $4) RETURNING id;
UPDATE vehicles SET plate_no = $2, name = $3, type = $4, fuel_type = $5, is_active = $6 WHERE id = $1;
UPDATE vehicles SET is_active = false WHERE id = $1;            -- "deactivate"

-- 4. FUEL TRANSACTIONS -----------------------------------------------
-- Vehicles offered in the form
SELECT id, plate_no, name, fuel_type FROM vehicles WHERE is_active ORDER BY plate_no;
-- Default price and "last entries" card for the chosen vehicle
SELECT price_per_liter FROM fuel_transactions WHERE fuel_type = $1 ORDER BY txn_date DESC, id DESC LIMIT 1;
SELECT txn_date, liters, total_cost FROM fuel_transactions WHERE vehicle_id = $1 ORDER BY txn_date DESC, id DESC LIMIT 3;
SELECT max(odometer_km) FROM fuel_transactions WHERE vehicle_id = $1;   -- shown as "Last: 70,494"
-- Save (total_cost is calculated by the database; the trigger rejects bad odometers/dates)
INSERT INTO fuel_transactions (vehicle_id, recorded_by, txn_date, fuel_type, liters, price_per_liter, odometer_km, reference_no, notes)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id, total_cost;
DELETE FROM fuel_transactions WHERE id = $1;                     -- Admin / Manager only
-- History table
SELECT t.id, t.txn_date, v.plate_no, t.fuel_type, t.liters, t.price_per_liter, t.total_cost, t.odometer_km, u.full_name AS recorded_by
  FROM fuel_transactions t JOIN vehicles v ON v.id = t.vehicle_id LEFT JOIN users u ON u.id = t.recorded_by
 WHERE ($1::bigint IS NULL OR t.vehicle_id = $1)
   AND ($2::date   IS NULL OR date_trunc('month', t.txn_date) = $2)
 ORDER BY t.txn_date DESC, t.id DESC LIMIT 10 OFFSET $3;

-- 5. ANALYTICS -------------------------------------------------------
-- Fuel Cost / Consumption tabs: month series, optionally for one vehicle or fuel type
SELECT date_trunc('month', t.txn_date)::date AS month, sum(t.total_cost) AS cost, sum(t.liters) AS liters
  FROM fuel_transactions t
 WHERE ($1::bigint IS NULL OR t.vehicle_id = $1) AND ($2::fuel_type IS NULL OR t.fuel_type = $2)
 GROUP BY 1 ORDER BY 1;
-- Vehicle Performance tab for one month ($1)
SELECT m.plate_no, m.type, m.fill_ups, m.liters, m.total_cost, m.avg_price_per_liter, e.distance_km, e.km_per_liter
  FROM v_vehicle_monthly m LEFT JOIN v_fuel_efficiency e ON e.vehicle_id = m.vehicle_id AND e.month = m.month
 WHERE m.month = $1 ORDER BY m.liters DESC;
-- Price Trend tab
SELECT month, fuel_type, avg_price_per_liter FROM v_monthly_summary ORDER BY month, fuel_type;

-- 6. FORECASTING (estimates, never guarantees) -------------------------
-- Moving average of the last 3 complete months
SELECT round(avg(liters), 0) AS forecast_liters
  FROM (SELECT liters FROM v_forecast_history ORDER BY month DESC LIMIT 3) h;
-- Linear trend over the last 6 complete months, projected one month ahead
WITH h AS (
  SELECT row_number() OVER (ORDER BY month) AS x, liters
    FROM (SELECT month, liters FROM v_forecast_history ORDER BY month DESC LIMIT 6) s
)
SELECT round((regr_intercept(liters, x) + regr_slope(liters, x) * (max(x) + 1))::numeric, 0) AS forecast_liters FROM h;

-- 7. SCENARIO ANALYSIS -----------------------------------------------
INSERT INTO scenarios (name, current_price, scenario_price, monthly_liters, created_by)
VALUES ($1, $2, $3, $4, $5) RETURNING id, current_cost, scenario_cost, cost_difference;
SELECT id, name, current_price, scenario_price, monthly_liters, cost_difference FROM scenarios ORDER BY created_at DESC;
DELETE FROM scenarios WHERE id = $1;

-- 8. REPORTS ---------------------------------------------------------
-- Fuel Expense Report, by month then by vehicle ($1 from, $2 to, $3 vehicle or NULL, $4 fuel type or NULL)
SELECT date_trunc('month', txn_date)::date AS month, count(*) AS fill_ups, sum(liters) AS liters,
       sum(total_cost) AS expense, round(sum(total_cost) / sum(liters), 2) AS avg_price
  FROM fuel_transactions
 WHERE txn_date BETWEEN $1 AND $2 AND ($3::bigint IS NULL OR vehicle_id = $3) AND ($4::fuel_type IS NULL OR fuel_type = $4)
 GROUP BY ROLLUP (1) ORDER BY 1;                        -- last row (NULL month) is the total
SELECT v.plate_no, v.name, sum(t.liters) AS liters, sum(t.total_cost) AS expense
  FROM fuel_transactions t JOIN vehicles v ON v.id = t.vehicle_id
 WHERE t.txn_date BETWEEN $1 AND $2 GROUP BY v.id ORDER BY expense DESC;
-- Log an export
INSERT INTO report_exports (report, period_label, format, filters, exported_by) VALUES ($1, $2, 'CSV', $3::jsonb, $4);
SELECT r.exported_at, r.report, r.period_label, r.format, u.full_name
  FROM report_exports r LEFT JOIN users u ON u.id = r.exported_by ORDER BY r.exported_at DESC LIMIT 8;

-- 9. USER MANAGEMENT (Admin) -------------------------------------------
SELECT id, full_name, email, role, is_active FROM users ORDER BY full_name;
INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, crypt($3, gen_salt('bf', 10)), $4) RETURNING id;
UPDATE users SET full_name = $2, email = $3, role = $4 WHERE id = $1;
UPDATE users SET password_hash = crypt($2, gen_salt('bf', 10)) WHERE id = $1;
-- Deactivate, but never the last active Admin (the app also checks this)
UPDATE users SET is_active = false
 WHERE id = $1 AND (role <> 'Admin' OR (SELECT count(*) FROM users WHERE role = 'Admin' AND is_active) > 1);
