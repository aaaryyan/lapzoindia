import jwt from 'jsonwebtoken';
import { env, isProd } from '../config/env.js';
import { query } from '../config/db.js';
import { AppError, asyncHandler } from '../lib/utils.js';

// Separate cookies + audiences so a customer session can never act as admin.
export const COOKIES = { customer: 'lz_token', admin: 'lz_admin' };
const MAX_AGE = { customer: 7 * 24 * 3600 * 1000, admin: 8 * 3600 * 1000 };

export function setAuthCookie(res, kind, user) {
  const token = jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, {
    audience: kind,
    expiresIn: Math.floor(MAX_AGE[kind] / 1000),
  });
  res.cookie(COOKIES[kind], token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: MAX_AGE[kind],
    path: '/',
  });
}

export const clearAuthCookie = (res, kind) => res.clearCookie(COOKIES[kind], { path: '/' });

const guard = (kind, requiredRole) =>
  asyncHandler(async (req, _res, next) => {
    const token = req.cookies?.[COOKIES[kind]];
    if (!token) throw new AppError(401, 'Authentication required');
    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET, { audience: kind });
    } catch {
      throw new AppError(401, 'Session expired, please log in again');
    }
    const { rows } = await query('SELECT id, name, email, phone, role FROM users WHERE id=$1', [payload.sub]);
    const user = rows[0];
    if (!user || user.role !== requiredRole) throw new AppError(401, 'Authentication required');
    req.user = user;
    next();
  });

export const requireAuth = guard('customer', 'customer');
export const requireAdmin = guard('admin', 'admin');
