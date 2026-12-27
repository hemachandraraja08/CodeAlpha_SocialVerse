'use strict';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { store, DEFAULT_HR_AVATAR } = require('../data/mockStore');
const { createAnonClient } = require('../config/supabase');
const { isSupabaseMode, signToken, setAuthCookie, clearAuthCookie } = require('../middleware/auth');
const { sanitizeUser } = require('../services/serializers');
const { getProfileWithStats, mapSupabaseError } = require('../services/supabaseService');
const AppError = require('../utils/AppError');

async function register(req, res, next) {
  try {
    const { name, handle, email, password } = req.body;
    const normalizedEmail = email.toLowerCase();
    const normalizedHandle = handle.toLowerCase();

    if (isSupabaseMode()) {
      const supabase = createAnonClient();
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            name,
            handle: normalizedHandle
          }
        }
      });

      if (error) {
        const msg = error.message || 'Registration failed.';
        const code = error.status === 422 || /already/i.test(msg) ? 409 : 400;
        return next(new AppError(code, msg, 'AUTH_REGISTER_FAILED'));
      }

      const token = data.session ? data.session.access_token : null;
      if (token) {
        setAuthCookie(res, token);
      }

      let profile = null;
      if (token && data.user) {
        const userClient = createAnonClient(token);
        const { data: row } = await userClient
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .maybeSingle();
        if (row) {
          profile = await getProfileWithStats(userClient, row, data.user.id, data.user.email);
        }
      }

      return res.status(201).json({
        token,
        requiresEmailConfirmation: !token,
        user: profile || {
          id: data.user?.id,
          name,
          handle: normalizedHandle,
          email: normalizedEmail,
          isPrivate: true
        }
      });
    }

    // Memory mode fallback
    if (store.users.some(u => u.email.toLowerCase() === normalizedEmail)) {
      return next(new AppError(409, 'An account with this email already exists.', 'EMAIL_EXISTS'));
    }
    if (store.users.some(u => u.handle.toLowerCase() === normalizedHandle)) {
      return next(new AppError(409, 'This username is already taken.', 'HANDLE_EXISTS'));
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(s => s[0].toUpperCase())
      .join('') || 'SV';

    const avatar = initials === 'HR'
      ? DEFAULT_HR_AVATAR
      : `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'%3E%3Crect width='128' height='128' rx='64' fill='%237c3aed'/%3E%3Ctext x='50%25' y='53%25' dominant-baseline='middle' text-anchor='middle' font-family='Inter,Arial,sans-serif' font-size='48' font-weight='800' fill='%23ffffff'%3E${encodeURIComponent(initials)}%3C/text%3E%3C/svg%3E`;

    const user = {
      id: `u_${crypto.randomBytes(6).toString('hex')}`,
      name,
      handle: normalizedHandle,
      email: normalizedEmail,
      passwordHash,
      avatar,
      cover: 'assets/images/covers/cover-night-peaks.jpg',
      bio: '',
      location: '',
      website: '',
      verified: false,
      isPrivate: true,
      interests: ['Technology', 'Travel', 'Food'],
      createdAt: Date.now()
    };

    store.users.push(user);
    const token = signToken(user.id);
    setAuthCookie(res, token);

    return res.status(201).json({
      token,
      user: sanitizeUser(user, user.id, { includePrivateEmail: true })
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (isSupabaseMode()) {
      const supabase = createAnonClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.toLowerCase(),
        password
      });
      if (error || !data.session || !data.user) {
        return next(new AppError(401, error?.message || 'Invalid email or password.', 'INVALID_CREDENTIALS'));
      }

      const token = data.session.access_token;
      setAuthCookie(res, token);

      const userClient = createAnonClient(token);
      const { data: row, error: pErr } = await userClient
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();

      if (pErr) return next(mapSupabaseError(pErr));
      const user = row
        ? await getProfileWithStats(userClient, row, data.user.id, data.user.email)
        : { id: data.user.id, email: data.user.email, isPrivate: true };

      return res.json({ token, user });
    }

    // Memory mode fallback
    const user = store.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      return next(new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS'));
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return next(new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS'));
    }
    const token = signToken(user.id);
    setAuthCookie(res, token);
    return res.json({
      token,
      user: sanitizeUser(user, user.id, { includePrivateEmail: true })
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    if (req.token) store.revokedTokens.add(req.token);
    if (isSupabaseMode() && req.supabase) {
      await req.supabase.auth.signOut().catch(() => {});
    }
    clearAuthCookie(res);
    return res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { data: row, error } = await req.supabase
        .from('profiles')
        .select('*')
        .eq('id', req.user.id)
        .maybeSingle();
      if (error) return next(mapSupabaseError(error));
      if (!row) return next(new AppError(404, 'Profile not found.', 'PROFILE_NOT_FOUND'));
      const user = await getProfileWithStats(req.supabase, row, req.user.id, req.user.email);
      return res.json({ user });
    }

    return res.json({
      user: sanitizeUser(req.user, req.user.id, { includePrivateEmail: true })
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login, logout, me };
