/* FuelWise backend: user management (Admin only).
   POST  /api/users              { name, email, role, password }
   PUT   /api/users/:id          { name, email, role, password? }   password is optional (reset)
   PATCH /api/users/:id/active   { active }
   Passwords are hashed by PostgreSQL (crypt + bcrypt). They are never returned. */
'use strict';

const router = require('express').Router();
const db = require('../db');
const { requireAuth, requireRole } = require('../auth');
const { wrap, bad, str, oneOf, idParam, isEmail, HttpError, ROLES } = require('../util');
const sql = require('../sql');

router.use(requireAuth, requireRole('Admin'));

const activeAdmins = async () =>
  Number(
    (await db.query(`SELECT count(*) AS n FROM users WHERE role = 'Admin' AND is_active`)).rows[0]
      .n,
  );

const common = (b) => {
  const email = str(b.email, 'Email', 120).toLowerCase();
  if (!isEmail(email)) throw bad('Enter a valid email address.');
  return { name: str(b.name, 'Full name', 80), email, role: oneOf(b.role, ROLES, 'Role') };
};
const emailTaken = async (email, exceptId) =>
  (await db.query('SELECT 1 FROM users WHERE email = $1 AND id <> $2', [email, exceptId])).rows
    .length > 0;

router.post(
  '/',
  wrap(async (req, res) => {
    const u = common(req.body);
    const pw = typeof req.body.password === 'string' ? req.body.password : '';
    if (pw.length < 6) throw bad('Choose a password with at least 6 characters.');
    if (await emailTaken(u.email, 0))
      throw new HttpError(409, 'That email already has an account.');
    const ins = await db.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, crypt($3, gen_salt('bf', 10)), $4) RETURNING id`,
      [u.name, u.email, pw, u.role],
    );
    const { rows } = await db.query(sql.USERS + ' WHERE id = $1', [ins.rows[0].id]);
    res.status(201).json(rows[0]);
  }),
);

router.put(
  '/:id',
  wrap(async (req, res) => {
    const id = idParam(req.params.id);
    const u = common(req.body);
    const pw = typeof req.body.password === 'string' ? req.body.password : '';
    if (pw && pw.length < 6) throw bad('The new password needs at least 6 characters.');
    const cur = (
      await db.query('SELECT role::text AS role, is_active FROM users WHERE id = $1', [id])
    ).rows[0];
    if (!cur) throw new HttpError(404, 'User not found.');
    if (cur.role === 'Admin' && cur.is_active && u.role !== 'Admin' && (await activeAdmins()) < 2)
      throw bad('Keep at least one active Admin.');
    if (await emailTaken(u.email, id))
      throw new HttpError(409, 'That email already has an account.');
    await db.query(
      `UPDATE users SET full_name = $2, email = $3, role = $4,
              password_hash = CASE WHEN $5 = '' THEN password_hash ELSE crypt($5, gen_salt('bf', 10)) END
        WHERE id = $1`,
      [id, u.name, u.email, u.role, pw],
    );
    const { rows } = await db.query(sql.USERS + ' WHERE id = $1', [id]);
    res.json(rows[0]);
  }),
);

router.patch(
  '/:id/active',
  wrap(async (req, res) => {
    const id = idParam(req.params.id);
    const active = req.body.active === true;
    if (id === req.user.id) throw bad('You cannot change your own status.');
    const cur = (
      await db.query('SELECT role::text AS role, is_active FROM users WHERE id = $1', [id])
    ).rows[0];
    if (!cur) throw new HttpError(404, 'User not found.');
    if (!active && cur.role === 'Admin' && cur.is_active && (await activeAdmins()) < 2)
      throw bad('Keep at least one active Admin.');
    await db.query('UPDATE users SET is_active = $2 WHERE id = $1', [id, active]);
    const { rows } = await db.query(sql.USERS + ' WHERE id = $1', [id]);
    res.json(rows[0]);
  }),
);

module.exports = router;
