/* FuelWise backend: saved what-if scenarios (Admin and Manager).
   POST   /api/scenarios      { name, cur, sc, lit }   current price, scenario price, liters per month
   DELETE /api/scenarios/:id */
'use strict';

const router = require('express').Router();
const db = require('../db');
const { requireAuth, requireRole } = require('../auth');
const { wrap, str, positive, idParam, HttpError } = require('../util');
const sql = require('../sql');

router.use(requireAuth, requireRole('Admin', 'Manager'));

router.post(
  '/',
  wrap(async (req, res) => {
    const b = req.body;
    const ins = await db.query(
      `INSERT INTO scenarios (name, current_price, scenario_price, monthly_liters, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [
        str(b.name, 'Scenario name', 80),
        positive(b.cur, 'Current price'),
        positive(b.sc, 'Scenario price'),
        positive(b.lit, 'Monthly liters'),
        req.user.id,
      ],
    );
    const { rows } = await db.query(sql.SCENARIOS + ' WHERE id = $1', [ins.rows[0].id]);
    res.status(201).json(rows[0]);
  }),
);

router.delete(
  '/:id',
  wrap(async (req, res) => {
    const del = await db.query('DELETE FROM scenarios WHERE id = $1 RETURNING id', [
      idParam(req.params.id),
    ]);
    if (!del.rows.length) throw new HttpError(404, 'Scenario not found.');
    res.json({ ok: true });
  }),
);

module.exports = router;
