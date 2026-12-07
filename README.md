# FuelWise: Fuel Cost Analytics and Decision Support System

Three parts, one folder each:

| Folder | What it is | Tech |
|---|---|---|
| `frontend/` | What the user sees: 9 screens, forms, charts | HTML, CSS, JavaScript (no framework) |
| `backend/` | The API and server: login, roles, rules, database access | Node.js, Express, JWT |
| `database/` | Tables, rules, views, sample data | PostgreSQL |

```
Browser (frontend/)  <--JSON over HTTP-->  Express API (backend/)  <--SQL-->  PostgreSQL (database/)
```

Express also serves the `frontend/` folder, so the whole system runs from one address.

## Requirements

- Node.js 18 or newer: https://nodejs.org
- PostgreSQL 14 or newer: https://www.postgresql.org/download

## Run it (first time)

**1. Create the database.** In a terminal, inside this folder:

```
createdb -U postgres fuelwise
psql -U postgres -d fuelwise -f database/01_schema.sql
psql -U postgres -d fuelwise -f database/02_seed.sql
```

(`01_schema.sql` creates the tables, `02_seed.sql` adds the sample data. If `createdb` or `psql` is not found, open "SQL Shell (psql)" from the Start menu, or use pgAdmin and run the two files there.)

**2. Set up the backend.**

```
cd backend
npm install
```

Copy `.env.example` to `.env` and edit it:

```
PORT=3000
DATABASE_URL=postgres://postgres:YOUR_PASSWORD@localhost:5432/fuelwise
JWT_SECRET=any-long-random-text
```

**3. Start.**

```
npm start
```

Open http://localhost:3000 and log in. Next times, only step 3 is needed.

## Sample logins

| Role | Email | Password | Can open |
|---|---|---|---|
| Admin | alice@company.com | admin123 | Everything, including Users |
| Manager | mark@company.com | manager123 | Everything except Users |
| Staff | jessa@company.com | staff123 | Dashboard, Vehicles (view only), Fuel Transactions, Settings |

(A fourth account, daniel@company.com / staff123, is Staff too.) You can also log in with the part of the email before the @ (for example `alice`) or the full name.

## The API

All routes start with `/api`. Except login, every route needs the header `Authorization: Bearer <token>`.

| Method and route | Who | What it does |
|---|---|---|
| `POST /auth/login` | anyone | `{identity, password}` returns `{token, user}` |
| `GET /auth/me` | logged in | the current user |
| `GET /bootstrap` | logged in | vehicles, transactions, scenarios, exports (and users for Admin) |
| `POST /vehicles`, `PUT /vehicles/:id` | Admin, Manager | add and edit vehicles (including activate and deactivate) |
| `POST /transactions` | logged in | record a fuel fill-up |
| `DELETE /transactions/:id` | Admin, Manager | delete a transaction |
| `POST /scenarios`, `DELETE /scenarios/:id` | Admin, Manager | save and delete what-if scenarios |
| `POST /exports` | Admin, Manager | log an exported report |
| `POST /users`, `PUT /users/:id`, `PATCH /users/:id/active` | Admin | manage users |
| `PUT /account/profile`, `PUT /account/password` | logged in | own name and password |
| `GET /health` | anyone | checks that the database answers |

## How the security works

- Passwords are stored as bcrypt hashes (PostgreSQL `crypt`). They are never sent to the browser.
- Login returns a signed token (JWT, 8 hours). The server re-reads the user's role and active status from the database on every request, so a deactivated or demoted user loses access immediately.
- Every route checks the role on the server. Hiding buttons in the front end is only for convenience.
- All SQL uses parameters (`$1, $2 ...`), which prevents SQL injection.
- Login is limited to 10 failed tries per 15 minutes per address.
- The database enforces the data rules too: no future dates, no zero liters, odometer cannot go down, no duplicate plates or emails, and `total_cost` is calculated by the database.

## Where things are

```
frontend/
  index.html            loads the scripts in order
  css/styles.css        all styling
  js/core/api.js        THE ONLY file that talks to the backend (fetch + token)
  js/core/store.js      in-memory copy of the data, filled by loadAll()
  js/core/events.js     clicks and form submits; each save calls the API
  js/core/*.js          calculations, forecasting, charts, routing
  js/pages/*.js         one file per screen
backend/
  server.js             starts Express, mounts the routes, serves frontend/
  src/db.js             PostgreSQL connection
  src/auth.js           token creation, login check, role check
  src/sql.js            SELECTs that shape rows for the front end
  src/util.js           input checks and error messages
  src/routes/           auth, bootstrap, vehicles, transactions, scenarios, exports, users, account
database/
  01_schema.sql         tables, constraints, triggers, views
  02_seed.sql           sample data (4 users, 13 vehicles, 188 transactions)
  03_queries.sql        reference SQL for each screen
```

## Troubleshooting

- **Blank page or "Cannot reach the server":** the backend is not running. Run `npm start` in `backend/` and open http://localhost:3000 (not the file directly).
- **`password authentication failed`:** the password in `DATABASE_URL` is wrong.
- **`database "fuelwise" does not exist`:** do step 1 again.
- **`JWT_SECRET is missing`:** you have not created `backend/.env` yet.
- **Port already in use:** change `PORT` in `.env` and open that port instead.
- **Using VS Code Live Server for the front end:** add this line in `frontend/index.html`, before the scripts: `<script>window.FUELWISE_API = 'http://localhost:3000';</script>` and keep the backend running.

## What is calculated where

The totals, month-over-month changes, km/L, forecasts and scenario results are calculated in the browser (`js/core/queries.js`, `forecast.js`) from the transactions the API returns. The database also has ready views for the same numbers (`database/03_queries.sql`) if your group wants to move the calculations to the server later.
