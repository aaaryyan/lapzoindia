import { ZodError } from 'zod';
import multer from 'multer';
import { isProd } from '../config/env.js';
import { AppError } from '../lib/utils.js';

export const notFound = (_req, res) => res.status(404).json({ error: 'Not found' });

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
  if (err.code === '23505') return res.status(409).json({ error: 'A record with these details already exists' });
  if (err.code === '23503') return res.status(409).json({ error: 'Record is referenced by other data' });
  if (err instanceof AppError) {
    if (err.status >= 500) console.error(err.message);
    return res.status(err.status).json({ error: err.message }); // deliberate, user-safe messages
  }
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: isProd ? 'Internal server error' : err.message });
}
