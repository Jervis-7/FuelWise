/* FuelWise backend: everything the screens need after login, in one call.
   GET /api/bootstrap -> { me, vehicles, transactions, scenarios, exports, users }
   "users" is only filled for an Admin; other roles get an empty list. */
'use strict';

const router = require('express').Router();
const db = require('../db');
const { requireAuth } = require('../auth');
const { wrap } = require('../util');
const sql = require('../sql');

router.get(
  '/',
  requireAuth,
  wrap(async (req, res) => {
    const isAdmin = req.user.role === 'Admin';
    const [vehicles, transactions, scenarios, exports, users] = await Promise.all([
      db.query(sql.VEHICLES + ' ORDER BY plate_no'),
      db.query(sql.TRANSACTIONS + ' ORDER BY t.txn_date, t.id'),
      db.query(sql.SCENARIOS + ' ORDER BY created_at DESC, id DESC'),
      db.query(sql.EXPORTS + ' ORDER BY x.exported_at DESC, x.id DESC LIMIT 8'),
      isAdmin ? db.query(sql.USERS + ' ORDER BY full_name') : Promise.resolve({ rows: [] }),
    ]);
    res.json({
      me: req.user,
      vehicles: vehicles.rows,
      transactions: transactions.rows,
      scenarios: scenarios.rows,
      exports: exports.rows,
      users: users.rows,
    });
  }),
);

module.exports = router;
