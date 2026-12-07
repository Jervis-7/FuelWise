-- =====================================================================
-- FuelWise: Fuel Cost Analytics and Decision Support System
-- PostgreSQL 14+ schema   (tested on PostgreSQL 16)
--
-- Run order:   01_schema.sql  ->  02_seed.sql  ->  (03_queries.sql is reference)
--   createdb fuelwise
--   psql -d fuelwise -f 01_schema.sql -f 02_seed.sql
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- password hashing (crypt / gen_salt)
CREATE EXTENSION IF NOT EXISTS citext;     -- case-insensitive email

-- ---------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------
CREATE TYPE user_role    AS ENUM ('Admin', 'Manager', 'Staff');
CREATE TYPE vehicle_type AS ENUM ('Truck', 'Van', 'Car', 'Motorcycle');
CREATE TYPE fuel_type    AS ENUM ('Diesel', 'Gasoline');
CREATE TYPE report_type  AS ENUM ('expense', 'consumption', 'performance', 'forecast', 'scenario');

-- Keeps updated_at current on every UPDATE
CREATE FUNCTION touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- ---------------------------------------------------------------------
-- users   (screen 1 Login, screen 9 User Management, Settings)
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name      text        NOT NULL CHECK (length(btrim(full_name)) > 0),
  email          citext      NOT NULL UNIQUE
                             CHECK (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  password_hash  text        NOT NULL,            -- bcrypt via crypt(); never store plain text
  role           user_role   NOT NULL DEFAULT 'Staff',
  is_active      boolean     NOT NULL DEFAULT true,
  last_login_at  timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER trg_users_touch BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ---------------------------------------------------------------------
-- vehicles   (screen 3 Vehicle Management)
-- Deactivate instead of deleting so fuel history stays intact.
-- ---------------------------------------------------------------------
CREATE TABLE vehicles (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plate_no    text         NOT NULL CHECK (length(btrim(plate_no)) > 0),
  name        text         NOT NULL CHECK (length(btrim(name)) > 0),
  type        vehicle_type NOT NULL,
  fuel_type   fuel_type    NOT NULL,
  is_active   boolean      NOT NULL DEFAULT true,
  created_at  timestamptz  NOT NULL DEFAULT now(),
  updated_at  timestamptz  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_vehicles_plate ON vehicles (upper(plate_no));
CREATE TRIGGER trg_vehicles_touch BEFORE UPDATE ON vehicles
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ---------------------------------------------------------------------
-- fuel_transactions   (screen 4 Fuel Transaction Recording)
-- The source of truth for dashboard, analytics, forecasting and reports.
-- total_cost is calculated by the database, so it can never disagree
-- with liters x price.
-- ---------------------------------------------------------------------
CREATE TABLE fuel_transactions (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vehicle_id       bigint        NOT NULL REFERENCES vehicles (id) ON DELETE RESTRICT,
  recorded_by      bigint        REFERENCES users (id) ON DELETE SET NULL,
  txn_date         date          NOT NULL,
  fuel_type        fuel_type     NOT NULL,
  liters           numeric(10,2) NOT NULL CHECK (liters > 0),
  price_per_liter  numeric(8,2)  NOT NULL CHECK (price_per_liter > 0),
  total_cost       numeric(12,2) GENERATED ALWAYS AS (round(liters * price_per_liter, 2)) STORED,
  odometer_km      integer       CHECK (odometer_km >= 0),
  reference_no     text,
  notes            text,
  created_at       timestamptz   NOT NULL DEFAULT now(),
  updated_at       timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX ix_txn_date          ON fuel_transactions (txn_date);
CREATE INDEX ix_txn_vehicle_date  ON fuel_transactions (vehicle_id, txn_date);
CREATE TRIGGER trg_txn_touch BEFORE UPDATE ON fuel_transactions
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- Business rules the form enforces, repeated here so no client can bypass them:
--  * the vehicle must be active when a transaction is first recorded
--  * the date cannot be in the future
--  * an odometer reading cannot be lower than the vehicle's earlier readings
CREATE FUNCTION check_fuel_transaction() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  prev_odo integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT (SELECT is_active FROM vehicles WHERE id = NEW.vehicle_id) THEN
      RAISE EXCEPTION 'Vehicle % is inactive and cannot receive new fuel transactions', NEW.vehicle_id
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.txn_date > current_date THEN
      RAISE EXCEPTION 'Transaction date cannot be in the future'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF NEW.odometer_km IS NOT NULL THEN
    SELECT max(odometer_km) INTO prev_odo
      FROM fuel_transactions
     WHERE vehicle_id = NEW.vehicle_id
       AND txn_date <= NEW.txn_date
       AND odometer_km IS NOT NULL
       AND id IS DISTINCT FROM NEW.id;
    IF prev_odo IS NOT NULL AND NEW.odometer_km < prev_odo THEN
      RAISE EXCEPTION 'Odometer % km is lower than the last reading (% km) for this vehicle', NEW.odometer_km, prev_odo
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_txn_check BEFORE INSERT OR UPDATE ON fuel_transactions
  FOR EACH ROW EXECUTE FUNCTION check_fuel_transaction();

-- ---------------------------------------------------------------------
-- scenarios   (screen 7 Scenario Analysis, saved what-if runs)
-- ---------------------------------------------------------------------
CREATE TABLE scenarios (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name             text          NOT NULL CHECK (length(btrim(name)) > 0),
  current_price    numeric(8,2)  NOT NULL CHECK (current_price  > 0),
  scenario_price   numeric(8,2)  NOT NULL CHECK (scenario_price > 0),
  monthly_liters   numeric(12,2) NOT NULL CHECK (monthly_liters > 0),
  current_cost     numeric(14,2) GENERATED ALWAYS AS (round(current_price  * monthly_liters, 2)) STORED,
  scenario_cost    numeric(14,2) GENERATED ALWAYS AS (round(scenario_price * monthly_liters, 2)) STORED,
  cost_difference  numeric(14,2) GENERATED ALWAYS AS (round((scenario_price - current_price) * monthly_liters, 2)) STORED,
  created_by       bigint        REFERENCES users (id) ON DELETE SET NULL,
  created_at       timestamptz   NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- report_exports   (screen 8 Reports, "Recent Exports")
-- ---------------------------------------------------------------------
CREATE TABLE report_exports (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  report        report_type NOT NULL,
  period_label  text        NOT NULL,           -- e.g. 'Oct 2026', 'Last 3 months'
  format        text        NOT NULL DEFAULT 'CSV' CHECK (format IN ('CSV', 'PDF', 'XLSX')),
  filters       jsonb       NOT NULL DEFAULT '{}'::jsonb,   -- vehicle / fuel type used
  exported_by   bigint      REFERENCES users (id) ON DELETE SET NULL,
  exported_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_exports_at ON report_exports (exported_at DESC);

-- =====================================================================
-- Views: the numbers each screen needs, already aggregated
-- =====================================================================

-- Dashboard + Analytics "Fuel Cost" / "Consumption" / "Price Trend"
CREATE VIEW v_monthly_summary AS
SELECT date_trunc('month', txn_date)::date AS month,
       fuel_type,
       count(*)                            AS fill_ups,
       sum(liters)                         AS liters,
       sum(total_cost)                     AS total_cost,
       round(sum(total_cost) / sum(liters), 2) AS avg_price_per_liter,
       min(price_per_liter)                AS min_price,
       max(price_per_liter)                AS max_price
  FROM fuel_transactions
 GROUP BY 1, 2;

-- Fleet-wide month totals with month-over-month change (dashboard tiles)
CREATE VIEW v_monthly_totals AS
WITH m AS (
  SELECT date_trunc('month', txn_date)::date AS month,
         count(*) AS fill_ups, sum(liters) AS liters, sum(total_cost) AS total_cost,
         count(DISTINCT vehicle_id) AS vehicles_fueled
    FROM fuel_transactions GROUP BY 1
)
SELECT month, fill_ups, liters, total_cost, vehicles_fueled,
       round(total_cost / liters, 2)                                   AS avg_price_per_liter,
       round((total_cost / NULLIF(lag(total_cost) OVER w, 0) - 1) * 100, 1) AS cost_change_pct,
       round((liters     / NULLIF(lag(liters)     OVER w, 0) - 1) * 100, 1) AS liters_change_pct
  FROM m WINDOW w AS (ORDER BY month);

-- Analytics "Vehicle Consumption" and "Vehicle Performance"
CREATE VIEW v_vehicle_monthly AS
SELECT date_trunc('month', t.txn_date)::date AS month,
       v.id AS vehicle_id, v.plate_no, v.name, v.type,
       count(*)           AS fill_ups,
       sum(t.liters)      AS liters,
       sum(t.total_cost)  AS total_cost,
       round(sum(t.total_cost) / sum(t.liters), 2) AS avg_price_per_liter
  FROM fuel_transactions t JOIN vehicles v ON v.id = t.vehicle_id
 GROUP BY 1, v.id, v.plate_no, v.name, v.type;

-- km per liter, full-tank method: distance since the previous odometer
-- reading divided by the liters of the later fill-up.
CREATE VIEW v_fuel_efficiency AS
WITH ordered AS (
  SELECT t.*,
         lag(odometer_km) OVER (PARTITION BY vehicle_id ORDER BY txn_date, id) AS prev_odometer
    FROM fuel_transactions t
   WHERE odometer_km IS NOT NULL
)
SELECT date_trunc('month', txn_date)::date AS month,
       vehicle_id,
       sum(odometer_km - prev_odometer)                  AS distance_km,
       sum(liters)                                       AS liters_used,
       round(sum(odometer_km - prev_odometer) / sum(liters), 2) AS km_per_liter
  FROM ordered
 WHERE prev_odometer IS NOT NULL AND odometer_km > prev_odometer
 GROUP BY 1, vehicle_id;

-- Forecasting input: complete months only (the current month is partial)
CREATE VIEW v_forecast_history AS
SELECT month, liters, total_cost, avg_price_per_liter
  FROM v_monthly_totals
 WHERE month < date_trunc('month', current_date)::date
 ORDER BY month;
