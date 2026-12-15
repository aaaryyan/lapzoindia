import 'dotenv/config';
import { z } from 'zod';

const emptyToUndef = (v) => (v === '' ? undefined : v);
const opt = (s) => z.preprocess(emptyToUndef, s.optional());

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(5000),
  HOST: z.string().optional(), // production: 127.0.0.1 so only the web server (nginx) can reach the app
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  RAZORPAY_KEY_ID: z.string().min(1),
  RAZORPAY_KEY_SECRET: z.string().min(1),
  RAZORPAY_WEBHOOK_SECRET: z.string().min(1),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(10).optional(),
  SHIPPING_FLAT_INR: z.coerce.number().min(0).default(0),

  // --- SEO / site identity ---
  SITE_URL: opt(z.string().url()), // public address of the website, e.g. https://lapzoindia.com
  ENABLE_SSR: opt(z.enum(['true', 'false'])), // server-side rendering (default: on in production)
  GA_MEASUREMENT_ID: opt(z.string().regex(/^G-[A-Z0-9]{4,20}$/, 'must look like G-XXXXXXXXXX')),
  GSC_VERIFICATION: opt(z.string().regex(/^[A-Za-z0-9_-]{20,100}$/, 'paste only the content="..." value')),
  BUSINESS_EMAIL: opt(z.string().email()), // shown on the website only if you set it
  BUSINESS_PHONE: opt(z.string().max(30)),
  BUSINESS_STREET_ADDRESS: opt(z.string().max(200)),
  BUSINESS_POSTAL_CODE: opt(z.string().max(12)),
  SOCIAL_LINKS: opt(z.string()), // comma-separated profile URLs (used in Organization schema)

  // --- Contact form email (SMTP) ---
  CONTACT_TO_EMAIL: opt(z.string().email()),
  SMTP_HOST: opt(z.string()),
  SMTP_PORT: opt(z.coerce.number().int().min(1).max(65535)),
  SMTP_SECURE: opt(z.enum(['true', 'false'])),
  SMTP_USER: opt(z.string()),
  SMTP_PASS: opt(z.string()),
  SMTP_FROM: opt(z.string()),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const i of parsed.error.issues) console.error(` - ${i.path.join('.')}: ${i.message}`);
  process.exit(1);
}
export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
