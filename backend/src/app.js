'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const config = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const apiRoutes = require('./routes');

const app = express();

// Trust exactly 1 reverse proxy hop (Render) so X-Forwarded-For works safely
// with express-rate-limit without allowing client IP spoofing.
app.set('trust proxy', 1);

// Instant liveness health check for Render — zero DB queries, zero auth, zero rate-limit delay
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'socialverse-backend',
    environment: config.nodeEnv,
    port: Number(process.env.PORT) || config.port,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      provider: config.dataProvider,
      supabaseConfigured: Boolean(config.supabase.url && config.supabase.anonKey)
    }
  });
});

// Security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// CORS restricted to configured origins (allows no-origin tools like curl / PowerShell tests)
app.use(cors({
  origin(origin, callback) {
    if (!origin || config.allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true
}));

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Lightweight Server-Timing header for measuring API latency without exposing secrets
app.use('/api', (_req, res, next) => {
  const start = process.hrtime.bigint();
  const origEnd = res.end;
  res.end = function endWithTiming(...args) {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    if (!res.headersSent) {
      res.setHeader('Server-Timing', `api;dur=${ms.toFixed(1)}`);
    }
    return origEnd.apply(this, args);
  };
  next();
});

// Global rate limit for API routes
app.use('/api', apiLimiter);

// Serve local uploaded images during development
app.use('/uploads', express.static(config.uploadsDir));

// Mount API router
app.use('/api', apiRoutes);

// Centralized 404 & Error Handlers
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
