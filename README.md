# FuelWise database (PostgreSQL 14+)

Tested on PostgreSQL 16. Holds the same sample records as the working prototype
(4 users, 13 vehicles, 188 fuel transactions, May–Oct 2026).

## Set up

```bash
createdb fuelwise
psql -d fuelwise -f 01_schema.sql      # tables, rules, views
psql -d fuelwise -f 02_seed.sql        # sample data (optional)
```

| File | What it is |
|---|---|
| `01_schema.sql` | Tables, constraints, triggers, and the views the screens read from |
| `02_seed.sql` | Sample data. Passwords are bcrypt hashes: `alice` admin123, `mark` manager123, `jessa` / `daniel` staff123 |
| `03_queries.sql` | The SQL behind each of the 9 screens, with `$1, $2…` bind parameters |

## Tables

```mermaid
erDiagram
    users ||--o{ fuel_transactions : records
    vehicles ||--o{ fuel_transactions : "is fueled in"
    users ||--o{ scenarios : saves
    users ||--o{ report_exports : exports
    users {
        bigint id PK
        text full_name
        citext email UK
        text password_hash
        user_role role
        boolean is_active
        timestamptz last_login_at
    }
    vehicles {
        bigint id PK
        text plate_no UK
        text name
        vehicle_type type
        fuel_type fuel_type
        boolean is_active
    }
    fuel_transactions {
        bigint id PK
        bigint vehicle_id FK
        bigint recorded_by FK
        date txn_date
        fuel_type fuel_type
        numeric liters
        numeric price_per_liter
        numeric total_cost "calculated"
        integer odometer_km
        text reference_no
        text notes
    }
    scenarios {
        bigint id PK
        text name
        numeric current_price
        numeric scenario_price
        numeric monthly_liters
        numeric cost_difference "calculated"
        bigint created_by FK
    }
    report_exports {
        bigint id PK
        report_type report
        text period_label
        text format
        jsonb filters
        bigint exported_by FK
    }
```

Forecasts are not stored. They are calculated from the history each time, so they
always reflect the latest records (see section 6 of `03_queries.sql`).

## Views (what each screen reads)

| View | Used by |
|---|---|
| `v_monthly_totals` | Dashboard tiles, month-over-month change |
| `v_monthly_summary` | Analytics: cost, consumption, price trend (by fuel type) |
| `v_vehicle_monthly` | Dashboard insight, Analytics: vehicle consumption and performance |
| `v_fuel_efficiency` | Analytics: km/L from odometer readings |
| `v_forecast_history` | Forecasting (complete months only) |

## Rules the database enforces

These match the form checks in the prototype, so a client or API cannot bypass them.

- `total_cost` and the scenario costs are **calculated by the database**, never typed in.
- Liters and price must be above zero. The date cannot be in the future.
- A new transaction needs an **active** vehicle. Odometer cannot go below the vehicle's earlier readings.
- Plate numbers and emails are unique, ignoring case. Emails must look like emails.
- A vehicle with fuel history cannot be deleted. Deactivate it (`is_active = false`).
- Passwords are stored with bcrypt (`crypt(..., gen_salt('bf'))`), never as plain text.

## Connecting to the app (already done in backend/)

The prototype keeps everything in a `db` object inside the browser. In a real system:

1. Put an API between the screens and PostgreSQL. The browser must never connect to the database directly.
2. Replace the prototype's `load()` and `persist()` with API calls. Each query in `03_queries.sql` maps to one endpoint.
3. Enforce roles on the server (Admin / Manager / Staff). The prototype hides pages, but only the API can really block them.
4. Pass user input as bind parameters (`$1, $2…`), never by joining strings.
5. Log in with the query in section 1, then issue a session or token. Never return `password_hash` to the browser.
