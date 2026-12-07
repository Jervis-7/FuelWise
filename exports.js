/* FuelWise backend: log of exported reports (Admin and Manager).
   POST /api/exports  { type, title, period }  -> the new log row */
'use strict';

const router = require('express').Router();
const db = require('../db');
const { requireAuth, requireRole } = require('../auth');
const { wrap, str, oneOf, REPORT_TYPES } = require('../util');
const sql = require('../sql');

router.use(requireAuth, requireRole('Admin', 'Manager'));

router.post(
  '/',
  wrap(async (req, res) => {
    const b = req.body;
    const type = oneOf(b.type, REPORT_TYPES, 'Report type');
    const title = str(b.title, 'Report title', 80);
    const ins = await db.query(
      `INSERT INTO report_exports (report, period_label, format, filters, exported_by)
       VALUES ($1, $2, 'CSV', $3::jsonb, $4) RETURNING id`,
      [type, str(b.period, 'Period', 60), JSON.stringify({ title }), req.user.id],
    );
    const { rows } = await db.query(sql.EXPORTS + ' WHERE x.id = $1', [ins.rows[0].id]);
    res.status(201).json(rows[0]);
  }),
);

module.exports = router;
