/* FuelWise backend: vehicles (Admin and Manager can change; everyone can read via /api/bootstrap).
   POST /api/vehicles        { plate, name, type, fuel }
   PUT  /api/vehicles/:id    { plate, name, type, fuel, active } */
'use strict';

const router = require('express').Router();
const db = require('../db');
const { requireAuth, requireRole } = require('../auth');
const { wrap, str, oneOf, idParam, HttpError, VEHICLE_TYPES, FUEL_TYPES } = require('../util');
const sql = require('../sql');

router.use(requireAuth, requireRole('Admin', 'Manager'));

const fields = (b) => ({
  plate: str(b.plate, 'Plate number', 30).toUpperCase(),
  name: str(b.name, 'Vehicle name', 80),
  type: oneOf(b.type, VEHICLE_TYPES, 'Vehicle type'),
  fuel: oneOf(b.fuel, FUEL_TYPES, 'Fuel type'),
});

router.post(
  '/',
  wrap(async (req, res) => {
    const v = fields(req.body);
    const dup = await db.query('SELECT 1 FROM vehicles WHERE upper(plate_no) = $1', [v.plate]);
    if (dup.rows.length) throw new HttpError(409, v.plate + ' is already registered.');
    const ins = await db.query(
      'INSERT INTO vehicles (plate_no, name, type, fuel_type) VALUES ($1, $2, $3, $4) RETURNING id',
      [v.plate, v.name, v.type, v.fuel],
    );
    const { rows } = await db.query(sql.VEHICLES + ' WHERE id = $1', [ins.rows[0].id]);
    res.status(201).json(rows[0]);
  }),
);

router.put(
  '/:id',
  wrap(async (req, res) => {
    const id = idParam(req.params.id);
    const v = fields(req.body);
    const active = req.body.active !== false;
    const dup = await db.query('SELECT 1 FROM vehicles WHERE upper(plate_no) = $1 AND id <> $2', [
      v.plate,
      id,
    ]);
    if (dup.rows.length) throw new HttpError(409, v.plate + ' is already registered.');
    const upd = await db.query(
      `UPDATE vehicles SET plate_no = $2, name = $3, type = $4, fuel_type = $5, is_active = $6
        WHERE id = $1 RETURNING id`,
      [id, v.plate, v.name, v.type, v.fuel, active],
    );
    if (!upd.rows.length) throw new HttpError(404, 'Vehicle not found.');
    const { rows } = await db.query(sql.VEHICLES + ' WHERE id = $1', [id]);
    res.json(rows[0]);
  }),
);

module.exports = router;
