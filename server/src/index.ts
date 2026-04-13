import 'dotenv/config';
import { existsSync } from 'fs';
import path from 'path';

import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';

import pool from './db/pool';
import authRoutes from './routes/auth';
import favoritesRoutes from './routes/favorites';
import fuelRoutes from './routes/fuel';
import healthRoutes from './routes/health';
import jobRoutes from './routes/jobs';
import locationRoutes from './routes/location';
import mapkitRoutes from './routes/mapkit';
import publicRoutes from './routes/public';
import searchRoutes from './routes/search';
import shopRoutes from './routes/shop';
import { loadRuntimeSecrets } from './services/runtimeSecrets';

const app = express();

app.get('/health-check', (req, res) => {
  res.status(200).send('OK');
});
const PORT = parseInt(process.env.PORT || '3001', 10);
const IS_CLOUD_RUN = !!process.env.K_SERVICE || !!process.env.K_REVISION;
const UNHANDLED_REJECTION_DEDUPE_MS = parseInt(process.env.UNHANDLED_REJECTION_DEDUPE_MS || '60000', 10);

const recentUnhandledRejections = new Map<string, { ts: number; skipped: number }>();

function normalizeErrorDetail(detail: string): string {
  return detail
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/g, '<ts>')
    .replace(/0x[0-9a-f]+/gi, '<hex>')
    .replace(/:\d+:\d+/g, ':<line>:<col>')
    .replace(/\s+at\s+[^(]+\([^)]*\)/g, ' at <stack-frame>')
    .replace(/\b\d{16,}\b/g, '<snowflake>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
}

function isExpectedVoiceIpDiscoveryDisconnect(detail: string): boolean {
  const d = detail.toLowerCase();
  const ipDiscoverySocketClosed = /cannot\s+perform\s+ip\s+discovery[\s\S]{0,120}socket\s+closed/i.test(d);
  return ipDiscoverySocketClosed;
}

function shouldLogUnhandledRejection(detail: string): { shouldLog: boolean; skipped: number } {
  const key = normalizeErrorDetail(detail);
  const now = Date.now();
  const previous = recentUnhandledRejections.get(key);
  if (!previous) {
    recentUnhandledRejections.set(key, { ts: now, skipped: 0 });
    return { shouldLog: true, skipped: 0 };
  }
  if (now - previous.ts < UNHANDLED_REJECTION_DEDUPE_MS) {
    previous.skipped += 1;
    recentUnhandledRejections.set(key, previous);
    return { shouldLog: false, skipped: previous.skipped };
  }
  const skipped = previous.skipped;
  recentUnhandledRejections.set(key, { ts: now, skipped: 0 });
  return { shouldLog: true, skipped };
}

if (IS_CLOUD_RUN) {
  app.set('trust proxy', 1);
}

process.on('unhandledRejection', (reason) => {
  const detail = reason instanceof Error ? reason.stack || reason.message : String(reason);

  if (isExpectedVoiceIpDiscoveryDisconnect(detail)) {
    const { shouldLog, skipped } = shouldLogUnhandledRejection(`voice-ip-discovery:${detail}`);
    if (shouldLog) {
      console.warn(`[VOICE] Suppressed expected transient voice disconnect rejection${skipped > 0 ? ` (repeated ${skipped}x)` : ''}`);
    }
    return;
  }

  const { shouldLog, skipped } = shouldLogUnhandledRejection(detail);
  if (!shouldLog) return;

  console.error('Unhandled rejection:', detail);
});

process.on('uncaughtException', (err) => {
  const detail = err instanceof Error ? err.stack || err.message : String(err);
  console.error('Uncaught exception:', detail);
});

// Validate required production env vars
if (process.env.NODE_ENV === 'production' && !process.env.FRONTEND_URL) {
  throw new Error('FRONTEND_URL environment variable is required in production');
}

// Security
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "https://accounts.google.com", "https://apis.google.com", "https://maps.googleapis.com", "https://connect.facebook.net", "https://cdn.apple-mapkit.com"],
      scriptSrcAttr: ["'none'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://accounts.google.com", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "blob:", "data:", "https://storage.googleapis.com", "https://maps.googleapis.com", "https://maps.gstatic.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      connectSrc: ["'self'", "https://accounts.google.com", "https://maps.googleapis.com", "https://www.googleapis.com", "https://graph.facebook.com", "https://ipapi.co", "https://cdn.apple-mapkit.com", "https://mapsresources-pa.googleapis.com"],
      workerSrc: ["'self'", "blob:"],
      frameSrc: ["'self'", "https://accounts.google.com"],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: [],
    },
  },
}));

// Defense-in-depth legacy headers for older clients/proxies.
app.use((_req, res, next) => {
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});

const CORS_ORIGIN: cors.CorsOptions['origin'] = process.env.NODE_ENV === 'production'
  ? process.env.FRONTEND_URL || false
  : /^http:\/\/localhost:(8081|19000|19006|3000|3001)$/;

app.use(cors({
  origin: CORS_ORIGIN,
  credentials: true,
}));

// Body parsing with size limits
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/location', locationRoutes);
app.use('/api/mapkit', mapkitRoutes);
app.use('/api/fuel', fuelRoutes);
app.use('/api/shop', shopRoutes);
app.use('/api/favorites', favoritesRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/health', healthRoutes);

// API 404 handler — must come after routes but before SPA fallback
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  void next;
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

// Serve Expo web build in production
const clientDir = path.join(__dirname, '..', '..', 'dist');
const clientIndexPath = path.join(clientDir, 'index.html');
if (existsSync(clientIndexPath)) {
  app.use(express.static(clientDir));
  // SPA fallback: any non-API route serves index.html
  app.get(/^\/(?!api\/).*/, (_req, res) => {
    res.sendFile(clientIndexPath);
  });
} else {
  console.warn(`Web client build missing at ${clientIndexPath}; serving API/bot only on this host.`);
  app.get(/^\/(?!api\/).*/, (_req, res) => {
    res.status(503).type('text/plain').send('Web client build is not available on this host.');
  });
}

// Graceful shutdown
let cleanupInterval: ReturnType<typeof setInterval>;
const server = app.listen(PORT, () => {
  console.log(`ASAP server running on http://localhost:${PORT}`);

  void (async () => {
    await loadRuntimeSecrets().catch(() => {});
  })();

  // Clean up expired sessions and 2FA codes every hour
  cleanupInterval = setInterval(async () => {
    try {
      const sessions = await pool.query('DELETE FROM sessions WHERE expires_at < NOW()');
      const codes = await pool.query('DELETE FROM two_factor_codes WHERE expires_at < NOW()');
      const fuelSearches = await pool.query('DELETE FROM fuel_searches WHERE created_at < NOW() - INTERVAL \'90 days\'');
      const priceSearches = await pool.query('DELETE FROM price_searches WHERE created_at < NOW() - INTERVAL \'90 days\'');
      const authEvents = await pool.query('DELETE FROM auth_events WHERE created_at < NOW() - INTERVAL \'90 days\'');
      const removedCount = (sessions.rowCount ?? 0) + (codes.rowCount ?? 0) + (fuelSearches.rowCount ?? 0) + (priceSearches.rowCount ?? 0) + (authEvents.rowCount ?? 0);
      if (removedCount > 0) {
        console.log(`Cleanup: removed ${sessions.rowCount} sessions, ${codes.rowCount} 2FA codes, ${fuelSearches.rowCount} fuel searches, ${priceSearches.rowCount} price searches, ${authEvents.rowCount} auth events`);
      }
    } catch (err) {
      console.error('Session cleanup error:', err instanceof Error ? err.message : 'Unknown');
    }
  }, 60 * 60 * 1000);
});

function shutdown(signal: string) {
  console.log(`${signal} received, shutting down gracefully`);
  clearInterval(cleanupInterval);
  server.close(async () => {
    await pool.end();
    console.log('Server shut down');
    process.exit(0);
  });
  // Force exit after 10s if graceful shutdown stalls
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
