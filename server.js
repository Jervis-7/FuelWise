/* FuelWise backend: starts the Express server.
   - /api/...  the REST API (JSON)
   - everything else serves the front end from ../frontend, so one command runs the whole system. */
'use strict';

require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const db = require('./src/db');
const { errorHandler } = require('./src/util');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Copy .env.example to .env and set it.');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is missing. Copy .env.example to .env and set it.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  next();
});

app.get('/api/health', async (req, res, next) => {
  try {
    await db.query('SELECT 1');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/bootstrap', require('./src/routes/bootstrap'));
app.use('/api/vehicles', require('./src/routes/vehicles'));
app.use('/api/transactions', require('./src/routes/transactions'));
app.use('/api/scenarios', require('./src/routes/scenarios'));
app.use('/api/exports', require('./src/routes/exports'));
app.use('/api/users', require('./src/routes/users'));
app.use('/api/account', require('./src/routes/account'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.use(errorHandler);

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log('FuelWise running at http://localhost:' + port));
