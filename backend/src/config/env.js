'use strict';

const crypto = require('crypto');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Never hardcode real production secrets.
// In development without a .env file, generate an ephemeral per-boot secret so tokens
// are still cryptographically signed and never rely on a predictable string literal.
const ephemeralDevSecret = crypto.randomBytes(48).toString('hex');
const isProd = process.env.NODE_ENV === 'production';

if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('FATAL: JWT_SECRET (min 32 chars) must be set in production.');
}

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port: Number(process.env.PORT || 5000),
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://127.0.0.1:4173,http://localhost:4173,http://127.0.0.1:5500,http://localhost:5500')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean),
  jwtSecret: process.env.JWT_SECRET || ephemeralDevSecret,
  jwtUsingEphemeralSecret: !process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieSecure: process.env.COOKIE_SECURE === 'true' || isProd,
  dataProvider: (process.env.DATA_PROVIDER || 'memory').toLowerCase(),
  maxUploadSizeBytes: Number(process.env.MAX_UPLOAD_SIZE_MB || 5) * 1024 * 1024,
  uploadsDir: path.resolve(__dirname, '../../uploads'),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 300),
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX || 30),
  supabase: {
    url: process.env.SUPABASE_URL || '',
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    storageBucket: process.env.SUPABASE_STORAGE_BUCKET || 'socialverse-media'
  }
};

module.exports = config;
