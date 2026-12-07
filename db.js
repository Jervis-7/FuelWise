/* FuelWise backend: PostgreSQL connection (one shared pool).
   Always pass user input as parameters ($1, $2 ...), never by joining strings into SQL. */
'use strict';

const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
