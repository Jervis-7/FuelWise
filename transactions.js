/* FuelWise backend: fuel transactions.
   POST   /api/transactions       any logged-in user   { vehicleId, date, fuelType, liters, price, odometer, ref, notes }
   DELETE /api/transactions/:id   Admin and Manager
   total_cost is calculated by the database; a database trigger also rejects future dates,
   inactive vehicles and odometer readings lower than the vehicle's earlier ones. */
'use strict';

const router = require('express').Router();
const db = require('../db');
const { requireAuth, requireRole } = require('../auth');
const {
  wrap,
  bad,
  positive,
  oneOf,
  optStr,
  idParam,
  isNum,
  HttpError,
  FUEL_TYPES,
} = require('../util');
const sql = require('../sql');

router.use(requireAuth);

router.post(
  '/',
  wrap(async (req, res) => {
    const b = req.body;
    const vehicleId = idParam(b.vehicleId);
    const date = typeof b.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : null;
    if (!date) throw bad('Choose the date of the fill-up.');
    const fuelType = oneOf(b.fuelType, FUEL_TYPES, 'Fuel type');
    const liters = positive(b.liters, 'Liters');
    const price = positive(b.price, 'Price per liter');
    let odometer = null;
    if (b.odometer !== null && b.odometer !== undefined && b.odometer !== '') {
      if (!isNum(b.odometer) || Number(b.odometer) < 0 || !Number.isInteger(Number(b.odometer)))
        throw bad('The odometer reading must be a whole number, zero or more.');
      odometer = Number(b.odometer);
    }
    const veh = await db.query('SELECT is_active FROM vehicles WHERE id = $1', [vehicleId]);
    if (!veh.rows.length) throw bad('Choose a vehicle.');
    if (!veh.rows[0].is_active)
      throw bad('That vehicle is inactive and cannot receive new fuel transactions.');

    const ins = await db.query(
      `INSERT INTO fuel_transactions
         (vehicle_id, recorded_by, txn_date, fuel_type, liters, price_per_liter, odometer_km, reference_no, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [
        vehicleId,
        req.user.id,
        date,
        fuelType,
        liters,
        price,
        odometer,
        optStr(b.ref, 60) || null,
        optStr(b.notes) || null,
      ],
    );
    const { rows } = await db.query(sql.TRANSACTIONS + ' WHERE t.id = $1', [ins.rows[0].id]);
    res.status(201).json(rows[0]);
  }),
);

router.delete(
  '/:id',
  requireRole('Admin', 'Manager'),
  wrap(async (req, res) => {
    const del = await db.query('DELETE FROM fuel_transactions WHERE id = $1 RETURNING id', [
      idParam(req.params.id),
    ]);
    if (!del.rows.length) throw new HttpError(404, 'Transaction not found.');
    res.json({ ok: true });
  }),
);

module.exports = router;
