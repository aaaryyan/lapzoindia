import crypto from 'crypto';

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export const uniqueSlug = (text) => `${slugify(text) || 'item'}-${crypto.randomBytes(3).toString('hex')}`;

export const toPaise = (rupees) => Math.round(Number(rupees) * 100);
