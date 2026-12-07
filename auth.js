/* FuelWise backend: login.
   POST /api/auth/login  { identity, password }  ->  { token, user }
   GET  /api/auth/me                              ->  { user } */
'use strict';

const router = require('express').Router();
const db = require('../db');
const { signToken, requireAuth } = require('../auth');
const { HttpError, wrap } = require('../util');

/* Very small brake against password guessing: 10 failed tries per 15 minutes per address. */
const fails = new Map();
const WINDOW = 15 * 60 * 1000;
const recent = (ip) => (fails.get(ip) || []).filter((t) => Date.now() - t < WINDOW);

router.post(
  '/login',
  wrap(async (req, res) => {
    const identity = typeof req.body.identity === 'string' ? req.body.identity.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!identity || !password)
      throw new HttpError(400, 'Enter your email or username and your password.');
    if (recent(req.ip).length >= 10)
      throw new HttpError(429, 'Too many attempts. Try again in a few minutes.');

    /* The password is checked inside PostgreSQL: crypt() compares against the bcrypt hash. */
    const { rows } = await db.query(
      `SELECT id::text AS id, full_name AS name, email::text AS email, role::text AS role, is_active
         FROM users
        WHERE (email = $1 OR lower(full_name) = lower($1) OR lower(split_part(email::text, '@', 1)) = lower($1))
          AND password_hash = crypt($2, password_hash)
        LIMIT 1`,
      [identity, password],
    );
    if (!rows.length) {
      fails.set(req.ip, [...recent(req.ip), Date.now()]);
      throw new HttpError(401, 'The email or password is incorrect. Check them and try again.');
    }
    const u = rows[0];
    if (!u.is_active)
      throw new HttpError(403, 'This account is deactivated. Contact your administrator.');
    fails.delete(req.ip);
    await db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [u.id]);
    res.json({
      token: signToken(u.id),
      user: { id: u.id, name: u.name, email: u.email, role: u.role },
    });
  }),
);

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

module.exports = router;
