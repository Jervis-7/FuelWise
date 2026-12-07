/* FuelWise backend: the logged-in user's own account (any role).
   PUT /api/account/profile   { name }
   PUT /api/account/password  { current, password } */
'use strict';

const router = require('express').Router();
const db = require('../db');
const { requireAuth } = require('../auth');
const { wrap, bad, str } = require('../util');

router.use(requireAuth);

router.put(
  '/profile',
  wrap(async (req, res) => {
    const name = str(req.body.name, 'Name', 80);
    await db.query('UPDATE users SET full_name = $2 WHERE id = $1', [req.user.id, name]);
    res.json({ user: { ...req.user, name } });
  }),
);

router.put(
  '/password',
  wrap(async (req, res) => {
    const current = typeof req.body.current === 'string' ? req.body.current : '';
    const next = typeof req.body.password === 'string' ? req.body.password : '';
    if (next.length < 6) throw bad('The new password needs at least 6 characters.');
    const ok = await db.query(
      'SELECT 1 FROM users WHERE id = $1 AND password_hash = crypt($2, password_hash)',
      [req.user.id, current],
    );
    if (!ok.rows.length) throw bad('The current password is incorrect.');
    await db.query(`UPDATE users SET password_hash = crypt($2, gen_salt('bf', 10)) WHERE id = $1`, [
      req.user.id,
      next,
    ]);
    res.json({ ok: true });
  }),
);

module.exports = router;
