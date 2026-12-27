'use strict';

const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { createAnonClient } = require('../config/supabase');
const { store } = require('../data/mockStore');
const AppError = require('../utils/AppError');

function isSupabaseMode() {
  return config.dataProvider === 'supabase';
}

function extractToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  if (req.cookies && req.cookies.sv_token) {
    return req.cookies.sv_token;
  }
  return null;
}

function signToken(userId) {
  return jwt.sign({ sub: userId }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn
  });
}

function setAuthCookie(res, token) {
  res.cookie('sv_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

function clearAuthCookie(res) {
  res.clearCookie('sv_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure
  });
}

// Short-lived in-memory token verification cache (30s TTL).
// Immediately bypassed whenever a token is added to `store.revokedTokens` on logout.
const VERIFIED_TOKEN_CACHE = new Map();
const TOKEN_CACHE_TTL_MS = 30 * 1000;

async function resolveSupabaseUser(token) {
  const cached = VERIFIED_TOKEN_CACHE.get(token);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      authUser: cached.authUser,
      supabase: createAnonClient(token)
    };
  }
  const authClient = createAnonClient();
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data || !data.user) {
    VERIFIED_TOKEN_CACHE.delete(token);
    return null;
  }
  VERIFIED_TOKEN_CACHE.set(token, {
    authUser: data.user,
    expiresAt: Date.now() + TOKEN_CACHE_TTL_MS
  });
  // Keep cache bounded
  if (VERIFIED_TOKEN_CACHE.size > 200) {
    const firstKey = VERIFIED_TOKEN_CACHE.keys().next().value;
    VERIFIED_TOKEN_CACHE.delete(firstKey);
  }
  return { authUser: data.user, supabase: createAnonClient(token) };
}

async function requireAuth(req, _res, next) {
  const token = extractToken(req);
  if (!token) {
    return next(new AppError(401, 'Authentication required', 'AUTH_REQUIRED'));
  }

  if (isSupabaseMode()) {
    if (store.revokedTokens.has(token)) {
      return next(new AppError(401, 'Session has been logged out', 'TOKEN_REVOKED'));
    }
    try {
      const resolved = await resolveSupabaseUser(token);
      if (!resolved) {
        return next(new AppError(401, 'Invalid or expired Supabase session token', 'TOKEN_INVALID'));
      }
      req.authUser = resolved.authUser;
      req.user = { id: resolved.authUser.id, email: resolved.authUser.email };
      req.supabase = resolved.supabase;
      req.token = token;
      return next();
    } catch {
      return next(new AppError(401, 'Authentication verification failed', 'TOKEN_INVALID'));
    }
  }

  // Fallback memory mode
  if (store.revokedTokens.has(token)) {
    return next(new AppError(401, 'Session has been logged out', 'TOKEN_REVOKED'));
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = store.users.find(u => u.id === payload.sub);
    if (!user) {
      return next(new AppError(401, 'User account not found', 'USER_NOT_FOUND'));
    }
    req.user = user;
    req.token = token;
    return next();
  } catch {
    return next(new AppError(401, 'Invalid or expired authentication token', 'TOKEN_INVALID'));
  }
}

async function optionalAuth(req, _res, next) {
  const token = extractToken(req);

  if (isSupabaseMode()) {
    req.supabase = createAnonClient(token && !store.revokedTokens.has(token) ? token : null);
    if (!token || store.revokedTokens.has(token)) return next();
    try {
      const resolved = await resolveSupabaseUser(token);
      if (resolved) {
        req.authUser = resolved.authUser;
        req.user = { id: resolved.authUser.id, email: resolved.authUser.email };
        req.supabase = resolved.supabase;
        req.token = token;
      }
    } catch {
      // Proceed unauthenticated for optional routes
    }
    return next();
  }

  if (!token || store.revokedTokens.has(token)) return next();
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = store.users.find(u => u.id === payload.sub);
    if (user) {
      req.user = user;
      req.token = token;
    }
  } catch {
    // Ignore invalid optional token
  }
  return next();
}

module.exports = {
  isSupabaseMode,
  extractToken,
  signToken,
  setAuthCookie,
  clearAuthCookie,
  requireAuth,
  optionalAuth
};
