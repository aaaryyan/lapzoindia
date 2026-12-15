import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { env, isProd } from './config/env.js';
import { site } from './config/site.js';
import { pool } from './config/db.js';
import { notFound, errorHandler } from './middleware/error.js';
import { UPLOAD_DIR } from './lib/upload.js';
import contactRoutes from './routes/contact.js';
import seoRoutes from './routes/seo.js';
import { redirectMiddleware, noindexMiddleware } from './middleware/redirects.js';
import { createClientServer } from './ssr/index.js';
import { razorpayWebhook } from './routes/webhook.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import orderRoutes from './routes/orders.js';
import paymentRoutes from './routes/payments.js';
import adminRoutes from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set('trust proxy', 1);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // allow the Vite dev server to load /uploads images
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://checkout.razorpay.com', ...(env.GA_MEASUREMENT_ID ? ['https://www.googletagmanager.com'] : [])],
      frameSrc: ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
      connectSrc: ["'self'", 'https://lumberjack.razorpay.com', 'https://api.razorpay.com', ...(env.GA_MEASUREMENT_ID ? ['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://www.googletagmanager.com'] : [])],
      imgSrc: ["'self'", 'data:', 'https:'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
    },
  },
}));
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

// Webhook needs the raw body for signature verification -> mount BEFORE express.json()
app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }), razorpayWebhook);

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(noindexMiddleware);
app.use(redirectMiddleware);
app.use(seoRoutes);
app.use('/api', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false }));

app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true });
});
app.use('/api/auth', authRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api', catalogRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);

app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true, index: false })); // file names are random, so they never change
app.use(express.static(path.join(__dirname, '../public')));

// The built React app: static files + server-rendered pages (see src/ssr)
const client = await createClientServer();
const clientActive = client && (isProd || site.ssrEnabled);
if (clientActive) app.use(client.staticMiddleware);
app.use('/api', notFound);
if (clientActive) app.use(client.handler);

app.use(errorHandler);

export default app;
