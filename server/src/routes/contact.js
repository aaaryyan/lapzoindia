import { Router } from 'express';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { query } from '../config/db.js';
import { validate } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../lib/utils.js';
import { sendContactEmail } from '../services/mailer.js';

const router = Router();

// --- spam protection: honeypot + signed "form opened at" token + rate limit + link limit ---
const MIN_FILL_MS = 3000; const MAX_AGE_MS = 2 * 3600 * 1000;
const sign = (ts) => crypto.createHmac('sha256', env.JWT_SECRET).update(`contact:${ts}`).digest('hex').slice(0, 32);
const makeToken = () => { const ts = Date.now(); return `${ts}.${sign(ts)}`; };
function tokenOk(token) {
  const [ts, sig] = String(token || '').split('.');
  if (!ts || !sig || !/^\d+$/.test(ts)) return false;
  const a = Buffer.from(sig); const b = Buffer.from(sign(ts));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  const age = Date.now() - Number(ts);
  return age >= MIN_FILL_MS && age <= MAX_AGE_MS;
}

const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 6, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many messages from this connection. Please try again in an hour.' } });

const schema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(80),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address').max(120),
  phone: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, 'Enter a valid phone number').optional().or(z.literal('')),
  subject: z.string().trim().min(3, 'Please add a subject').max(120),
  message: z.string().trim().min(10, 'Please write at least 10 characters').max(4000),
  consent: z.literal(true, { errorMap: () => ({ message: 'Please accept the Privacy Policy to continue' }) }),
  token: z.string().max(100),
  website: z.string().max(200).optional().default(''), // honeypot: real people never fill this in
});

router.get('/token', (_req, res) => res.json({ token: makeToken() }));

router.post('/', limiter, validate(schema), asyncHandler(async (req, res) => {
  const m = req.body;
  if (m.website) return res.json({ ok: true }); // bot: pretend success, store nothing
  if (!tokenOk(m.token)) throw new AppError(400, 'Please wait a few seconds after opening the form, then send it again.');
  if ((m.message.match(/https?:\/\//gi) || []).length > 2) throw new AppError(400, 'Please remove some links from your message.');

  const ipHash = crypto.createHash('sha256').update(`${env.JWT_SECRET}:${req.ip}`).digest('hex').slice(0, 32);
  const { rows: [row] } = await query(
    `INSERT INTO contact_messages (name,email,phone,subject,message,ip_hash) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [m.name, m.email, m.phone || null, m.subject, m.message, ipHash]);

  const mail = await sendContactEmail(m); // the message is already safely stored even if email fails
  await query('UPDATE contact_messages SET email_status=$2, email_error=$3 WHERE id=$1', [row.id, mail.status, mail.error || null]);
  res.status(201).json({ ok: true });
}));

export default router;
