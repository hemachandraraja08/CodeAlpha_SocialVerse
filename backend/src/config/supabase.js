'use strict';

const { createClient } = require('@supabase/supabase-js');
const config = require('./env');

function isValidUrl(url) {
  return Boolean(url && /^https?:\/\//.test(url) && !url.includes('your-project-ref'));
}

function isValidKey(key) {
  return Boolean(key && !key.includes('your_supabase_') && key.length > 20);
}

function getSupabaseConfigStatus() {
  const urlOk = isValidUrl(config.supabase.url);
  const anonOk = isValidKey(config.supabase.anonKey);
  const serviceOk = isValidKey(config.supabase.serviceRoleKey);
  const keyType = !anonOk
    ? 'missing'
    : config.supabase.anonKey.startsWith('sb_publishable_')
      ? 'publishable'
      : 'anon-jwt';

  return {
    provider: config.dataProvider,
    supabaseConfigured: urlOk && anonOk,
    keyType,
    storageBucket: config.supabase.storageBucket,
    serviceRoleConfigured: serviceOk,
    readyForCutover: urlOk && anonOk
  };
}

/**
 * Creates a stateless Supabase client using ONLY the public/publishable key.
 * When `accessToken` is supplied, every PostgREST / Storage query executes
 * under that user's JWT so PostgreSQL RLS policies (`auth.uid()`) are strictly enforced.
 */
function createAnonClient(accessToken = null) {
  if (!isValidUrl(config.supabase.url) || !isValidKey(config.supabase.anonKey)) {
    throw new Error('Supabase URL or SUPABASE_ANON_KEY is not configured in backend/.env.');
  }

  const options = {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  };

  if (accessToken) {
    options.global = {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    };
  }

  return createClient(config.supabase.url, config.supabase.anonKey, options);
}

/**
 * Safe async connectivity check against Supabase Auth & PostgREST.
 * Never leaks secrets or internal stack details.
 */
/**
 * Safe async connectivity check against Supabase Auth & PostgREST.
 * Intentionally does NOT query `public.profiles` anonymously so private user
 * tables never require anonymous SELECT grants just to report server health.
 */
async function checkSupabaseHealth() {
  const status = getSupabaseConfigStatus();
  if (!status.supabaseConfigured) {
    return { ...status, connected: false, authReachable: false };
  }

  try {
    const authRes = await fetch(`${config.supabase.url.replace(/\/+$/, '')}/auth/v1/health`, {
      method: 'GET',
      headers: {
        apikey: config.supabase.anonKey
      }
    });
    const authReachable = authRes.ok;

    // Lightweight PostgREST schema check without reading any private rows.
    const restRes = await fetch(`${config.supabase.url.replace(/\/+$/, '')}/rest/v1/`, {
      method: 'HEAD',
      headers: {
        apikey: config.supabase.anonKey
      }
    });
    // 200 or 401/403 from PostgREST confirms the API gateway & Postgres endpoint are reachable.
    const restReachable = restRes.ok || restRes.status === 401 || restRes.status === 403;

    return {
      ...status,
      connected: authReachable && restReachable,
      authReachable,
      restReachable,
      privateTablesAnonymousAccess: 'blocked-by-design'
    };
  } catch (err) {
    return {
      ...status,
      connected: false,
      authReachable: false,
      restReachable: false,
      error: err.message
    };
  }
}

module.exports = {
  getSupabaseConfigStatus,
  createAnonClient,
  checkSupabaseHealth
};
