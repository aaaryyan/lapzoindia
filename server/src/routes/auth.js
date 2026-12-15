import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { query } from '../config/db.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, setAuthCookie, clearAuthCookie } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../lib/utils.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many attempts, try again later' } });

const phone = z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, 'Enter a valid phone number');
const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(120),
  phone,
  password: z.string().min(8).max(72),
});
const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(72) });

const DUMMY_HASH = bcrypt.hashSync('dummy-password', 12); // equalises timing for unknown emails
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone });

router.post('/register', limiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const { name, email, phone, password } = req.body;
  const hash = await bcrypt.hash(password, 12);
  let user;
  try {
    const r = await query(
      `INSERT INTO users (name,email,phone,password_hash,role) VALUES ($1,$2,$3,$4,'customer')
       RETURNING id,name,email,phone,role`, [name, email, phone, hash]);
    user = r.rows[0];
  } catch (e) {
    if (e.code === '23505') throw new AppError(409, 'An account with this email already exists');
    throw e;
  }
  setAuthCookie(res, 'customer', user);
  res.status(201).json({ user: publicUser(user) });
}));

router.post('/login', limiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { rows } = await query('SELECT * FROM users WHERE lower(email)=$1', [email]);
  const user = rows[0];
  const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok || user.role !== 'customer') throw new AppError(401, 'Invalid email or password');
  setAuthCookie(res, 'customer', user);
  res.json({ user: publicUser(user) });
}));

router.post('/logout', (_req, res) => { clearAuthCookie(res, 'customer'); res.json({ ok: true }); });

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

export default router;
