/* FuelWise backend: small helpers (errors, input checks, error handler). */
'use strict';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const bad = (m) => new HttpError(400, m);

/* Express 4 does not catch errors from async handlers by itself. */
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const str = (v, name, max = 120) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!s) throw bad(name + ' is required.');
  if (s.length > max) throw bad(name + ' is too long.');
  return s;
};
const optStr = (v, max = 500) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length > max) throw bad('Text is too long.');
  return s;
};
const isNum = (v) =>
  (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) &&
  Number.isFinite(Number(v));
const positive = (v, name) => {
  if (!isNum(v) || !(Number(v) > 0)) throw bad(name + ' must be more than zero.');
  return Number(v);
};
const oneOf = (v, list, name) => {
  if (!list.includes(v)) throw bad(name + ' is not valid.');
  return v;
};
const idParam = (s) => {
  if (!/^\d{1,18}$/.test(String(s))) throw new HttpError(404, 'Not found.');
  return String(s);
};
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

const ROLES = ['Admin', 'Manager', 'Staff'];
const VEHICLE_TYPES = ['Truck', 'Van', 'Car', 'Motorcycle'];
const FUEL_TYPES = ['Diesel', 'Gasoline'];
const REPORT_TYPES = ['expense', 'consumption', 'performance', 'forecast', 'scenario'];

/* Turns database errors into short messages for the screen. */
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.code === '23505') return res.status(409).json({ error: 'That value already exists.' });
  if (err.code === '23514') return res.status(400).json({ error: err.message });
  if (err.code === '23503')
    return res.status(400).json({ error: 'That record is still in use or does not exist.' });
  if (err.code === '22P02' || err.code === '22007')
    return res.status(400).json({ error: 'A value has the wrong format.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
}

module.exports = {
  HttpError,
  bad,
  wrap,
  str,
  optStr,
  isNum,
  positive,
  oneOf,
  idParam,
  isEmail,
  ROLES,
  VEHICLE_TYPES,
  FUEL_TYPES,
  REPORT_TYPES,
  errorHandler,
};
