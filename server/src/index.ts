import express from 'express';
import cors from 'cors';
import healthRouter, { sendHealthResponse } from './routes/health';
import couponsRouter from './routes/coupons';
import dealsRouter from './routes/deals';
import ingestRouter from './routes/ingest';
import sourcesRouter from './routes/sources';
import storeSuggestionsRouter from './routes/storeSuggestions';
import storesRouter from './routes/stores';
import submissionsRouter from './routes/submissions';
import adminRouter from './routes/admin';
import adminSessionRouter from './routes/adminSession';
import path from 'path';
import meRouter from './routes/me';
import legalRouter from './routes/legal';
import { env } from './env';
import { seedStores } from './services/storeRepository';
import { syncLegacyStoreMappings } from './services/couponRepository';
import { startFeedWorker } from './feed/worker';
import { rateLimit } from './middleware/rateLimit';
import { seedStarterOffersIfEmpty } from './services/seedOffers';

const app = express();

// Render and Railway sit behind a proxy; this makes req.ip the real client address for rate limiting.
app.set('trust proxy', 1);

app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-device-id', 'x-admin-token']
  })
);

app.use(express.json({ limit: '1mb' }));

// Limit writes from any one address: submissions and votes are the obvious spam targets.
const writeLimiter = rateLimit({ windowMs: 60_000, max: 30 });
const submissionLimiter = rateLimit({ windowMs: 60 * 60_000, max: 10 });
app.use((req, res, next) => (req.method === 'GET' || req.path.startsWith('/api/admin') ? next() : writeLimiter(req, res, next)));

app.get('/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    time: new Date().toISOString()
  });
});

app.use('/api/health', healthRouter);
app.use('/api/coupons', couponsRouter);
app.use('/api/deals', dealsRouter);
app.use('/api/submissions', (req, res, next) => (req.method === 'POST' ? submissionLimiter(req, res, next) : next()), submissionsRouter);
app.use('/api/ingest', ingestRouter);
app.use('/api/sources', sourcesRouter);
app.use('/api/store-suggestions', storeSuggestionsRouter);
app.use('/api/stores', storesRouter);
app.use('/api/admin/session', adminSessionRouter);
app.use('/api/admin', adminRouter);

// Admin portal: a private web page, added to the owner's Home Screen. Never cached, never framed.
app.use(
  '/admin',
  (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'"
    );
    next();
  },
  express.static(path.resolve(__dirname, '../public/admin'), { index: 'index.html', redirect: true })
);
app.use('/api/me', meRouter);

app.use('/', legalRouter);

app.get('/', (_req, res) => {
  res.json({ ok: true, app: 'Couponify API' });
});

const PORT = Number(process.env.PORT || 4000);

const start = async () => {
  await seedStores();
  await syncLegacyStoreMappings();
  await seedStarterOffersIfEmpty();
  // The old Reddit/RSS scraper (services/providerManager) is intentionally not started.
  // Offers come from admin-approved imports, reviewed submissions, or licensed feeds only.
  startFeedWorker();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
};

start().catch((error) => {
  console.error('Failed to start server', error);
  process.exit(1);
});
