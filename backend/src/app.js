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
    return callback(new Error(`Origin not allowed by CORS: ${origin}`));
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
