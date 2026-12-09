import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bookingsPreflightHandler from './api/bookings/preflight.ts';
import bookingsNotifyHandler from './api/bookings/notify.ts';
import paystackInitHandler from './api/paystack/initialize.ts';
import paystackVerifyHandler from './api/paystack/verify.ts';
import paystackWebhookHandler from './api/paystack/webhook.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readCliArg(flag: string): string | undefined {
  const eqPrefix = `${flag}=`;
  const eqArg = process.argv.find((arg) => arg.startsWith(eqPrefix));
  if (eqArg) return eqArg.slice(eqPrefix.length);
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return undefined;
}

const rawCliPort = readCliArg('--port');
const cliPort = rawCliPort !== undefined ? Number(rawCliPort) : NaN;
const envPort = Number(process.env.PORT);
const PORT =
  Number.isFinite(cliPort) && cliPort > 0
    ? cliPort
    : Number.isFinite(envPort) && envPort > 0
      ? envPort
      : 3000;
const HOST = readCliArg('--host') || '0.0.0.0';
const isProduction = process.env.NODE_ENV === 'production';

function createRateLimitHandler(message: string) {
  return (_req: Request, res: Response) => {
    const resetHeader = res.getHeader('Retry-After');
    const retryAfterSeconds = resetHeader ? Number(resetHeader) || 60 : 60;
    res.status(429).json({
      error: message,
      retryAfterSeconds,
    });
  };
}

// 1. Global rate limiter for all non-dev-asset endpoints (pages, static routes, unknown paths)
const globalLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: true,
  skip: (req: Request) => {
    if (isProduction) return false;
    return (
      req.path.startsWith('/@') ||
      req.path.startsWith('/src/') ||
      req.path.startsWith('/node_modules/')
    );
  },
  handler: createRateLimitHandler(
    'Too many requests from this IP. Please slow down and try again shortly.'
  ),
});

// 2. General /api rate limiter applied across every API route (including 404 API probes)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: true,
  handler: createRateLimitHandler('API rate limit exceeded. Please wait a few minutes and try again.'),
});

// 3. Strict mutation rate limiters for booking intake & email relay (3 per 15 minutes)
const bookingPreflightLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: 'draft-8',
  legacyHeaders: true,
  handler: createRateLimitHandler(
    'Too many booking attempts from this network. Please wait 15 minutes or reach us directly on WhatsApp.'
  ),
});

const bookingNotifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: 'draft-8',
  legacyHeaders: true,
  handler: createRateLimitHandler(
    'Too many booking notifications sent. Please wait 15 minutes before submitting again.'
  ),
});

// 4. Payment endpoint rate limiters
const paystackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: true,
  handler: createRateLimitHandler('Too many payment verification requests. Please wait a moment.'),
});

async function startServer() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security headers across Express responses (Vercel uses vercel.json for full edge headers + CSP)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.paystack.com" "https://standard.paystack.co")'
    );
    if (isProduction) {
      res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
    }
    next();
  });

  app.use(globalLimiter);
  app.use('/api', apiLimiter);

  // IMPORTANT: Webhook MUST receive raw Buffer body before express.json() for accurate HMAC-SHA512 verification
  app.post(
    '/api/paystack/webhook',
    express.raw({ type: 'application/json', limit: '128kb' }),
    (req: Request, res: Response) => {
      // Forward raw body cleanly through Node IncomingMessage stream replacement or req.body buffer
      if (Buffer.isBuffer(req.body)) {
        const raw = req.body;
        const originalOn = req.on.bind(req);
        const asyncIter = async function* () {
          yield raw;
        };
        (req as unknown as Record<symbol, unknown>)[Symbol.asyncIterator] = asyncIter;
        void originalOn;
      }
      void paystackWebhookHandler(req, res);
    }
  );

  // Parse bounded JSON for all other /api endpoints
  app.use('/api', express.json({ limit: '16kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, status: 'healthy', timestamp: new Date().toISOString() });
  });

  app.post('/api/bookings/preflight', bookingPreflightLimiter, (req: Request, res: Response) => {
    void bookingsPreflightHandler(req, res);
  });

  app.post('/api/bookings/notify', bookingNotifyLimiter, (req: Request, res: Response) => {
    void bookingsNotifyHandler(req, res);
  });

  app.post('/api/paystack/initialize', paystackLimiter, (req: Request, res: Response) => {
    void paystackInitHandler(req, res);
  });

  app.get('/api/paystack/verify', paystackLimiter, (req: Request, res: Response) => {
    void paystackVerifyHandler(req, res);
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: Error & { status?: number }, _req: Request, res: Response, next: NextFunction) => {
    if (err && err.status === 400) {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }
    next(err);
  });

  if (!isProduction) {
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true, hmr: false, ws: false },
        appType: 'spa',
      })
    );

    app.use((req: Request, res: Response, next: NextFunction) => {
      vitePromise
        .then((vite) => {
          vite.middlewares(req, res, next);
        })
        .catch(next);
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`GENZ CODE server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
