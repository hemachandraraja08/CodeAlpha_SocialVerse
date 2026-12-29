/* ==========================================================================
   SocialVerse — Optimized API Service Layer (Supabase via Express API)
   • Configurable API base URL for local & production (Netlify/Render)
   • Selective page-scoped fetching (avoids redundant requests on every page)
   • Short-lived user-scoped sessionStorage cache (45s TTL) for fast nav
   • Clears all private cached data on logout or 401
   • Keeps sample content strictly isolated from real Supabase user data
   • NEVER stores passwords or secret credentials in browser storage
   ========================================================================== */

window.SVApi = (() => {
  const metaApi = document.querySelector('meta[name="sv-api-base"]')?.content?.trim();
  const isLocalHost = ['127.0.0.1', 'localhost'].includes(window.location.hostname);
  const PROD_API_BASE = 'https://codealpha-socialverse-backend.onrender.com/api';
  const API_BASE = window.SV_API_BASE || metaApi || (isLocalHost ? 'http://127.0.0.1:5000/api' : PROD_API_BASE);

  const TOKEN_KEY = 'socialverse_session_token_v1';
  const CACHE_KEY = 'socialverse_user_cache_v1';
  const CACHE_TTL_MS = 3 * 60 * 1000; // 3-min user-scoped cache (cleared on logout / 401)
  const THEME_KEY = 'socialverse_theme_v1';
  const SAMPLE_INTERACTIONS_KEY = 'socialverse_sample_interactions_v1';
  const inFlightGets = new Map();

  // Purge obsolete demo session keys safely
  try {
    localStorage.removeItem('socialverse_demo_state_v1');
    localStorage.removeItem('socialverse_mode_v1');
  } catch {}

  const cache = {
    initialized: false,
    user: null,
    users: [],
    posts: [],
    stories: [],
    conversations: [],
    notifications: [],
    savedIds: new Set(),
    loaded: { users: false, posts: false, stories: false, conversations: false, notifications: false },
    lastError: null
  };

  function makeInitialsAvatar(name = 'SV') {
    const initials = String(name || 'SV')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(s => s[0].toUpperCase())
      .join('') || 'SV';
    return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%235b21b6'/%3E%3Cstop offset='100%25' stop-color='%23a855f7'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='128' height='128' rx='64' fill='url(%23g)'/%3E%3Ctext x='50%25' y='53%25' dominant-baseline='middle' text-anchor='middle' font-family='Plus Jakarta Sans,Inter,Arial,sans-serif' font-size='48' font-weight='800' fill='%23ffffff'%3E${encodeURIComponent(initials)}%3C/text%3E%3C/svg%3E`;
  }

  // ---- Per-User Sample Content & Practice Chat State (isolated from Supabase) ----
  function getSampleStateKey() {
    const uid = cache.user && cache.user.id ? cache.user.id : 'anon';
    return `socialverse_sample_state_v2_${uid}`;
  }
  function loadSampleInteractions() {
    try {
      const raw = localStorage.getItem(getSampleStateKey());
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        liked: Array.isArray(parsed.liked) ? parsed.liked : [],
        saved: Array.isArray(parsed.saved) ? parsed.saved : [],
        followedSamples: Array.isArray(parsed.followedSamples) ? parsed.followedSamples : [],
        comments: parsed.comments && typeof parsed.comments === 'object' ? parsed.comments : {},
        practiceChats: parsed.practiceChats && typeof parsed.practiceChats === 'object' ? parsed.practiceChats : {}
      };
    } catch {
      return { liked: [], saved: [], followedSamples: [], comments: {}, practiceChats: {} };
    }
  }
  function saveSampleInteractions(data) {
    try { localStorage.setItem(getSampleStateKey(), JSON.stringify(data)); } catch {}
  }
  function getSampleCreators() {
    const list = (window.SVSeedData && Array.isArray(window.SVSeedData.SAMPLE_CREATORS))
      ? window.SVSeedData.SAMPLE_CREATORS
      : [];
    const ix = loadSampleInteractions();
    return list.map(c => {
      const isF = ix.followedSamples.includes(c.id);
      return {
        ...c,
        isFollowing: isF,
        followStatus: isF ? 'accepted' : 'none',
        followers: (c.baseFollowers || 0) + (isF ? 1 : 0),
        following: c.baseFollowing || 0
      };
    });
  }
  function getSampleCreatorByHandle(handle) {
    if (!handle) return null;
    const clean = String(handle).replace(/^@/, '').toLowerCase();
    return getSampleCreators().find(c => c.handle.toLowerCase() === clean) || null;
  }
  function toggleSampleFollow(sampleUserId) {
    const ix = loadSampleInteractions();
    const idx = ix.followedSamples.indexOf(sampleUserId);
    let following;
    if (idx === -1) {
      ix.followedSamples.push(sampleUserId);
      following = true;
    } else {
      ix.followedSamples.splice(idx, 1);
      following = false;
    }
    saveSampleInteractions(ix);
    const updated = getSampleCreators().find(c => c.id === sampleUserId);
    const detail = {
      userId: sampleUserId,
      following,
      followStatus: following ? 'accepted' : 'none',
      followers: updated ? updated.followers : 0,
      isSample: true
    };
    document.dispatchEvent(new CustomEvent('sv:follow-changed', { detail }));
    return detail;
  }
  // Self-contained fallback: the practice inbox must work even if data.js
  // has no SAMPLE_PRACTICE_CHATS export. No sample is an Auth account.
  const practiceExamples = [
    ['sai_kiran', 'Sai Kiran', 'Welcome to SocialVerse! How is your project going?'],
    ['sravani_reddy', 'Sravani Reddy', 'హాయ్! SocialVerse లోకి స్వాగతం.'],
    ['karthik_varma', 'Karthik Varma', 'Have you tried the Explore page?'],
    ['anusha_reddy', 'Anusha Reddy', 'ఈరోజు కొత్త ఫొటో పోస్ట్ చేద్దాం.'],
    ['harsha_vardhan', 'Harsha Vardhan', 'Let’s test the messaging feature.']
  ];
  function practiceSeeds() {
    const raw = window.SVSeedData?.SAMPLE_PRACTICE_CHATS;
    const creators = getSampleCreators();
    const valid = Array.isArray(raw) ? raw.filter(s =>
      s && typeof s.id === 'string' && Array.isArray(s.messages) &&
      creators.some(c => c.id === s.userId)
    ) : [];
    if (valid.length >= 5) return valid;
    return practiceExamples.map(([handle, name, text]) => {
      const creator = creators.find(c =>
        String(c.name || '').trim().toLowerCase() === name.toLowerCase()
      );
      const existing = creator && valid.find(s => s.userId === creator.id);
      if (existing) return existing;
      return {
        id: 'practice_local_' + handle,
        userId: creator?.id || 'sample_u_practice_' + handle,
        otherUser: creator || { id: 'sample_u_practice_' + handle, name,
          handle: handle + '_sample', avatar: makeInitialsAvatar(name) },
        messages: [{ id: 'practice_intro_' + handle, from: 'them', text,
          image: null, time: 'Sample' }],
        unread: 0
      };
    });
  }
  function getPracticeConversations() {
    if (!cache.user?.id) return [];
    const ix = loadSampleInteractions();
    const creators = getSampleCreators();
    return practiceSeeds().map(s => {
      const other = s.otherUser || creators.find(c => c.id === s.userId);
      const saved = ix.practiceChats[s.id] || {};
      const userMsgs = Array.isArray(saved.messages) ? saved.messages : [];
      return {
        id: s.id, userId: s.userId, otherUser: other,
        isPractice: true, isRequest: false, blocked: Boolean(saved.blocked),
        unread: saved.read ? 0 : (s.unread || 0),
        messages: [...s.messages, ...userMsgs]
      };
    });
  }
  function sendPracticeMessage(convId, { text, image }) {
    if (!cache.user?.id || !practiceSeeds().some(s => s.id === convId)) {
      throw new Error('Choose a practice conversation first.');
    }
    const ix = loadSampleInteractions();
    if (!ix.practiceChats[convId]) ix.practiceChats[convId] = { messages: [], read: true, blocked: false };
    if (ix.practiceChats[convId].blocked) throw new Error('Conversation blocked.');
    const msg = {
      id: 'pm_u_' + Date.now(),
      from: 'me',
      text: (text || '').trim(),
      image: image || null,
      time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    };
    if (!Array.isArray(ix.practiceChats[convId].messages)) ix.practiceChats[convId].messages = [];
    ix.practiceChats[convId].messages.push(msg);
    ix.practiceChats[convId].read = true;
    try {
      localStorage.setItem(getSampleStateKey(), JSON.stringify(ix));
    } catch {
      throw new Error('Could not save practice message. Browser storage may be full or disabled.');
    }
    return msg;
  }
  function markPracticeRead(convId) {
    if (!cache.user?.id) return;
    const ix = loadSampleInteractions();
    if (!ix.practiceChats[convId]) ix.practiceChats[convId] = { messages: [], read: true, blocked: false };
    else ix.practiceChats[convId].read = true;
    saveSampleInteractions(ix);
  }
  function getHydratedSamplePosts() {
    const seed = window.SVSeedData;
    if (!seed || !Array.isArray(seed.SAMPLE_POSTS)) return [];
    const ix = loadSampleInteractions();
    return seed.SAMPLE_POSTS.map(p => {
      const liked = ix.liked.includes(p.id);
      const saved = ix.saved.includes(p.id);
      const userComments = (ix.comments[p.id] || []).map(c => ({
        ...c,
        user: cache.user || { id: 'me', name: 'You', handle: 'you', avatar: makeInitialsAvatar('Y') }
      }));
      return {
        ...p,
        likes: (p.likes || 0) + (liked ? 1 : 0),
        likedByMe: liked,
        bookmarkedByMe: saved,
        comments: [...(p.comments || []), ...userComments],
        isSample: true
      };
    });
  }

  // ---- Session Token & Short-Lived User-Scoped Cache ----
  function getSessionToken() {
    try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
  }
  function setSessionToken(token) {
    try {
      if (token) sessionStorage.setItem(TOKEN_KEY, token);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch {}
  }
  function clearPrivateCache() {
    try { sessionStorage.removeItem(CACHE_KEY); } catch {}
    cache.user = null;
    cache.users = [];
    cache.posts = [];
    cache.stories = [];
    cache.conversations = [];
    cache.notifications = [];
    cache.savedIds = new Set();
    cache.loaded = { users: false, posts: false, stories: false, conversations: false, notifications: false };
    cache.initialized = false;
  }
  function readSessionCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.ts || Date.now() - parsed.ts > CACHE_TTL_MS) return null;
      if (!parsed.user || !parsed.user.id) return null;
      return parsed;
    } catch {
      return null;
    }
  }
  function sanitizeCachedUser(u) {
    if (!u) return null;
    // Never store email or sensitive account data in browser sessionStorage cache
    const { email, ...safe } = u;
    return safe;
  }
  function writeSessionCache() {
    if (!cache.user) return;
    try {
      // Privacy rule: NEVER cache private messages (`conversations`) or `notifications`
      const safeLoaded = {
        users: Boolean(cache.loaded.users),
        posts: Boolean(cache.loaded.posts),
        stories: Boolean(cache.loaded.stories),
        conversations: false,
        notifications: false
      };
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({
        ts: Date.now(),
        user: sanitizeCachedUser(cache.user),
        users: cache.users,
        posts: cache.posts,
        stories: cache.stories,
        loaded: safeLoaded
      }));
    } catch {}
  }

  function isAuthenticated() {
    return Boolean(cache.user);
  }

  function preloadSessionCache() {
    const cached = readSessionCache();
    if (cached && getSessionToken()) {
      cache.user = cached.user;
      cache.users = cached.users || [];
      cache.posts = cached.posts || [];
      cache.stories = cached.stories || [];
      cache.conversations = [];
      cache.notifications = [];
      cache.loaded = {
        users: Boolean(cached.loaded?.users),
        posts: Boolean(cached.loaded?.posts),
        stories: Boolean(cached.loaded?.stories),
        conversations: false,
        notifications: false
      };
      cache.initialized = true;
      return true;
    }
    return false;
  }

  async function apiFetch(path, { method = 'GET', body, isFormData = false } = {}) {
    const isGet = method === 'GET';
    if (isGet && inFlightGets.has(path)) {
      return inFlightGets.get(path);
    }

    const token = getSessionToken();
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body && !isFormData) headers['Content-Type'] = 'application/json';

    const promise = (async () => {
      let res;
      try {
        res = await fetch(`${API_BASE}${path}`, {
          method,
          headers,
          credentials: 'include',
          body: isFormData ? body : body ? JSON.stringify(body) : undefined
        });
      } catch (_networkErr) {
        const err = new Error('The server is waking up or temporarily unavailable. Please wait a moment and try again.');
        err.status = 503;
        err.code = 'SERVER_UNAVAILABLE';
        throw err;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const isGatewayDown = res.status === 502 || res.status === 503 || res.status === 504;
        const msg = isGatewayDown
          ? 'The server is waking up or temporarily unavailable. Please wait a moment and try again.'
          : (data?.error?.message || `Request failed (${res.status})`);
        const err = new Error(msg);
        err.status = res.status;
        err.code = isGatewayDown ? 'SERVER_UNAVAILABLE' : (data?.error?.code || 'API_ERROR');
        err.details = data?.error?.details || null;
        throw err;
      }
      return data;
    })();

    if (isGet) {
      inFlightGets.set(path, promise);
      promise.finally(() => inFlightGets.delete(path));
    }
    return promise;
  }

  function normalizeUser(u) {
    if (!u) return null;
    return {
      ...u,
      avatar: u.avatar || makeInitialsAvatar(u.name),
      cover: u.cover || 'assets/images/covers/cover-night-peaks.jpg',
      bio: u.bio || '',
      location: u.location || '',
      website: u.website || '',
      followers: Number(u.followers || 0),
      following: Number(u.following || 0),
      isPrivate: Boolean(u.isPrivate),
      interests: Array.isArray(u.interests) ? u.interests : ['Technology', 'Travel', 'Food']
    };
  }
  function normalizePost(p) {
    return {
      ...p,
      createdAt: p.createdAt ? (typeof p.createdAt === 'number' ? p.createdAt : new Date(p.createdAt).getTime()) : Date.now(),
      comments: (p.comments || []).map(c => ({
        ...c,
        createdAt: c.createdAt ? (typeof c.createdAt === 'number' ? c.createdAt : new Date(c.createdAt).getTime()) : Date.now()
      }))
    };
  }
  function normalizeStory(s) {
    const ts = s.createdAt ? new Date(s.createdAt).getTime() : Date.now();
    const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
    const label = diffMin < 60 ? `${diffMin}m ago` : `${Math.floor(diffMin / 60)}h ago`;
    return { ...s, timestamp: label, seen: Boolean(s.seen) };
  }
  function normalizeConversation(c) {
    return {
      id: c.id,
      userId: c.otherUser ? c.otherUser.id : '',
      otherUser: normalizeUser(c.otherUser),
      online: false,
      unread: c.unread || 0,
      status: c.status,
      isRequest: Boolean(c.isRequest),
      blocked: Boolean(c.blocked),
      messages: (c.messages || []).map(m => ({
        id: m.id,
        from: m.fromMe ? 'me' : 'them',
        text: m.text || '',
        image: m.image || null,
        time: m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''
      }))
    };
  }

  // Selective page-scoped hydration
  function inferNeeds() {
    const page = (window.location.pathname.split('/').pop() || 'home.html').toLowerCase();
    if (page === 'home.html') return ['users', 'posts', 'stories'];
    if (page === 'explore.html' || page === 'saved.html') return ['posts'];
    if (page === 'search.html') return ['users', 'posts'];
    if (page === 'messages.html') return ['conversations'];
    if (page === 'notifications.html') return ['notifications', 'posts'];
    if (page === 'profile.html') return ['users', 'posts'];
    if (page === 'create-post.html') return ['posts'];
    return []; // settings.html, edit-profile.html need only `/auth/me`
  }

  async function hydrateSession(needs) {
    cache.lastError = null;
    preloadSessionCache();

    const missing = (needs || []).filter(k => !cache.loaded[k]);
    const hasToken = Boolean(getSessionToken());

    // Build all independent fetch jobs upfront so /auth/me runs IN PARALLEL with page data
    const makeJob = key => {
      if (key === 'users') return apiFetch('/users').then(r => {
        cache.users = (r.users || []).map(normalizeUser);
        if (cache.user && !cache.users.some(u => u.id === cache.user.id)) cache.users.unshift(cache.user);
        cache.loaded.users = true;
      });
      if (key === 'posts') return apiFetch('/posts').then(r => {
        cache.posts = (r.posts || []).map(normalizePost);
        cache.loaded.posts = true;
      });
      if (key === 'stories') return apiFetch('/stories').then(r => {
        cache.stories = (r.stories || []).map(normalizeStory);
        cache.loaded.stories = true;
      });
      if (key === 'conversations') return apiFetch('/messages/conversations').then(r => {
        cache.conversations = (r.conversations || []).map(normalizeConversation);
        cache.loaded.conversations = true;
      });
      if (key === 'notifications') return apiFetch('/notifications').then(r => {
        cache.notifications = (r.notifications || []).map(n => ({
          id: n.id,
          type: n.type,
          userId: n.actor ? n.actor.id : '',
          actor: n.actor ? normalizeUser(n.actor) : null,
          postId: n.postId || null,
          text: n.text,
          time: n.createdAt ? new Date(n.createdAt).toLocaleDateString() : '',
          read: Boolean(n.read)
        }));
        cache.loaded.notifications = true;
      });
      return Promise.resolve();
    };

    if (!cache.user) {
      if (hasToken && missing.length) {
        // Parallelize /auth/me with independent page fetches when token is already present
        const [meResult] = await Promise.allSettled([
          apiFetch('/auth/me').then(meData => {
            cache.user = normalizeUser(meData.user);
          }),
          ...missing.map(makeJob)
        ]);
        if (meResult.status === 'rejected') {
          cache.lastError = meResult.reason;
          if (meResult.reason?.status === 401) setSessionToken('');
          clearPrivateCache();
          return false;
        }
        if (cache.user && cache.loaded.users && !cache.users.some(u => u.id === cache.user.id)) {
          cache.users.unshift(cache.user);
        }
      } else {
        try {
          const meData = await apiFetch('/auth/me');
          cache.user = normalizeUser(meData.user);
        } catch (err) {
          cache.lastError = err;
          if (err.status === 401) setSessionToken('');
          clearPrivateCache();
          return false;
        }
        if (missing.length) await Promise.allSettled(missing.map(makeJob));
      }
    } else if (missing.length) {
      await Promise.allSettled(missing.map(makeJob));
    }

    cache.initialized = true;
    writeSessionCache();
    return true;
  }

  let readyPromise = null;
  async function ready({ redirectIfUnauth = true, needs = null } = {}) {
    const reqNeeds = Array.isArray(needs) ? needs : inferNeeds();
    if (!readyPromise) {
      readyPromise = hydrateSession(reqNeeds);
    }
    const ok = await readyPromise;
    if (!ok && redirectIfUnauth) {
      const next = encodeURIComponent(window.location.pathname.split('/').pop() || 'home.html');
      window.location.replace(`login.html?next=${next}`);
      return new Promise(() => {});
    }
    return { authenticated: ok, user: cache.user, error: cache.lastError };
  }

  // ---- Theme & Preferences ----
  function getTheme() {
    try { return localStorage.getItem(THEME_KEY) || 'dark'; } catch { return 'dark'; }
  }
  function setTheme(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, t); } catch {}
    return t;
  }
  function getPreferences() {
    return { privateAccount: cache.user ? Boolean(cache.user.isPrivate) : true };
  }
  function updatePreferences(patch) {
    if (patch.privateAccount !== undefined && cache.user) {
      cache.user.isPrivate = Boolean(patch.privateAccount);
      writeSessionCache();
      apiFetch('/users/me', { method: 'PATCH', body: { isPrivate: Boolean(patch.privateAccount) } }).catch(() => {});
    }
    return getPreferences();
  }

  // ---- Auth ----
  async function registerRemote({ name, handle, email, password }) {
    const res = await apiFetch('/auth/register', {
      method: 'POST',
      body: { name, handle, email, password }
    });
    if (res.token) {
      clearPrivateCache();
      setSessionToken(res.token);
      cache.user = normalizeUser(res.user);
      writeSessionCache();
      readyPromise = null;
    }
    return res;
  }
  async function loginRemote({ email, password }) {
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email, password }
    });
    if (res.token) {
      clearPrivateCache();
      setSessionToken(res.token);
      cache.user = normalizeUser(res.user);
      writeSessionCache();
      readyPromise = null;
    }
    return res;
  }
  async function logoutRemote() {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    setSessionToken('');
    clearPrivateCache();
    readyPromise = null;
  }

  // ---- Storage Upload ----
  async function uploadImageFile(file) {
    const form = new FormData();
    form.append('image', file);
    return apiFetch('/uploads/image', { method: 'POST', body: form, isFormData: true });
  }

  // ---- Users & Profiles ----
  function getCurrentUser() { return cache.user; }
  function getUsers() { return cache.users; }
  function getUserById(id) {
    if (cache.user && cache.user.id === id) return cache.user;
    const found = cache.users.find(u => u.id === id);
    if (found) return found;
    const sample = getSampleCreators().find(u => u.id === id);
    if (sample) return sample;
    const p = cache.posts.find(x => x.authorId === id);
    if (p?.author) return normalizeUser(p.author);
    const c = cache.conversations.find(x => x.otherUser?.id === id);
    if (c?.otherUser) return c.otherUser;
    const n = cache.notifications.find(x => x.actor?.id === id);
    if (n?.actor) return n.actor;
    return null;
  }
  function getUserByHandle(handle) {
    if (!handle) return cache.user;
    const clean = handle.replace(/^@/, '').toLowerCase();
    return cache.users.find(u => u.handle.toLowerCase() === clean) || cache.user;
  }
  function isFollowing(userId) {
    const u = cache.users.find(x => x.id === userId);
    return Boolean(u?.isFollowing);
  }
  function getFollowStatus(userId) {
    const u = cache.users.find(x => x.id === userId);
    if (u && u.followStatus) return u.followStatus;
    return u?.isFollowing ? 'accepted' : 'none';
  }
  async function toggleFollowAsync(userId) {
    if (String(userId).startsWith('sample_u_')) {
      return toggleSampleFollow(userId);
    }
    const res = await apiFetch(`/users/${encodeURIComponent(userId)}/follow`, { method: 'POST' });
    if (res.user) {
      const idx = cache.users.findIndex(x => x.id === userId);
      if (idx !== -1) cache.users[idx] = normalizeUser(res.user);
      else cache.users.push(normalizeUser(res.user));
    }
    // Refresh current user's own following count from Supabase
    try {
      const meRes = await apiFetch('/auth/me');
      if (meRes.user) {
        cache.user = normalizeUser(meRes.user);
        const myIdx = cache.users.findIndex(x => x.id === cache.user.id);
        if (myIdx !== -1) cache.users[myIdx] = cache.user;
      }
    } catch {}
    writeSessionCache();
    const detail = {
      userId,
      following: Boolean(res.isFollowing),
      followStatus: res.followStatus || (res.isFollowing ? 'accepted' : 'none'),
      followers: res.user ? Number(res.user.followers || 0) : 0
    };
    document.dispatchEvent(new CustomEvent('sv:follow-changed', { detail }));
    return detail;
  }
  function toggleFollow(userId) {
    toggleFollowAsync(userId).catch(err => console.warn('Follow error:', err.message));
    const u = cache.users.find(x => x.id === userId);
    return { following: Boolean(u?.isFollowing), followStatus: getFollowStatus(userId), followers: u ? u.followers : 0 };
  }
  async function getFollowRequestsAsync() {
    const res = await apiFetch('/users/me/follow-requests');
    return res.requests || [];
  }
  async function acceptFollowRequestAsync(followerId) {
    const res = await apiFetch(`/users/me/follow-requests/${encodeURIComponent(followerId)}/accept`, { method: 'POST' });
    // Refresh counts for current user
    try {
      const meRes = await apiFetch('/auth/me');
      if (meRes.user) cache.user = normalizeUser(meRes.user);
    } catch {}
    writeSessionCache();
    return res;
  }
  async function declineFollowRequestAsync(followerId) {
    return apiFetch(`/users/me/follow-requests/${encodeURIComponent(followerId)}/decline`, { method: 'POST' });
  }
  async function fetchFreshProfileAsync(idOrHandle) {
    const res = await apiFetch(`/users/${encodeURIComponent(idOrHandle)}`);
    const user = normalizeUser(res.user);
    const idx = cache.users.findIndex(x => x.id === user.id);
    if (idx !== -1) cache.users[idx] = user;
    else cache.users.push(user);
    writeSessionCache();
    return { user, canViewPosts: Boolean(res.canViewPosts), posts: (res.posts || []).map(normalizePost) };
  }
  async function updateProfileAsync(patch) {
    const res = await apiFetch('/users/me', { method: 'PATCH', body: patch });
    cache.user = normalizeUser(res.user);
    const idx = cache.users.findIndex(u => u.id === cache.user.id);
    if (idx !== -1) cache.users[idx] = cache.user;
    writeSessionCache();
    return cache.user;
  }

  // ---- Posts (Real Supabase + clearly labeled Sample Content) ----
  function getPosts({ includeSample = true } = {}) {
    const realPosts = [...cache.posts].sort((a, b) => b.createdAt - a.createdAt);
    if (!includeSample) return realPosts;
    return [...realPosts, ...getHydratedSamplePosts()];
  }
  function getPostById(id) {
    if (String(id).startsWith('sample_p_')) {
      return getHydratedSamplePosts().find(p => p.id === id) || null;
    }
    return cache.posts.find(p => p.id === id) || null;
  }
  function toggleLike(postId) {
    if (String(postId).startsWith('sample_p_')) {
      const ix = loadSampleInteractions();
      const idx = ix.liked.indexOf(postId);
      if (idx === -1) ix.liked.push(postId); else ix.liked.splice(idx, 1);
      saveSampleInteractions(ix);
      return getPostById(postId);
    }
    const p = cache.posts.find(x => x.id === postId);
    if (!p) return null;
    p.likedByMe = !p.likedByMe;
    p.likes = Math.max(0, p.likes + (p.likedByMe ? 1 : -1));
    writeSessionCache();
    apiFetch(`/posts/${encodeURIComponent(postId)}/like`, { method: 'POST' })
      .then(res => {
        const idx = cache.posts.findIndex(x => x.id === postId);
        if (idx !== -1 && res.post) { cache.posts[idx] = normalizePost(res.post); writeSessionCache(); }
      })
      .catch(() => {});
    return p;
  }
  function setLikeTrue(postId) {
    const p = getPostById(postId);
    if (!p) return null;
    return p.likedByMe ? p : toggleLike(postId);
  }
  function toggleBookmark(postId) {
    if (String(postId).startsWith('sample_p_')) {
      const ix = loadSampleInteractions();
      const idx = ix.saved.indexOf(postId);
      if (idx === -1) ix.saved.push(postId); else ix.saved.splice(idx, 1);
      saveSampleInteractions(ix);
      return getPostById(postId);
    }
    const p = cache.posts.find(x => x.id === postId);
    if (!p) return null;
    p.bookmarkedByMe = !p.bookmarkedByMe;
    writeSessionCache();
    apiFetch(`/posts/${encodeURIComponent(postId)}/bookmark`, { method: 'POST' }).catch(() => {});
    return p;
  }
  function addComment(postId, text) {
    const clean = (text || '').trim();
    if (!clean || !cache.user) return null;
    if (String(postId).startsWith('sample_p_')) {
      const ix = loadSampleInteractions();
      if (!Array.isArray(ix.comments[postId])) ix.comments[postId] = [];
      const comment = { id: 'sample_uc_' + Date.now(), userId: cache.user.id, text: clean, createdAt: Date.now() };
      ix.comments[postId].push(comment);
      saveSampleInteractions(ix);
      return { post: getPostById(postId), comment };
    }
    const p = cache.posts.find(x => x.id === postId);
    if (!p) return null;
    const comment = { id: 'c_tmp_' + Date.now(), userId: cache.user.id, text: clean, createdAt: Date.now() };
    p.comments.push(comment);
    writeSessionCache();
    apiFetch(`/posts/${encodeURIComponent(postId)}/comments`, { method: 'POST', body: { text: clean } })
      .then(res => {
        const idx = cache.posts.findIndex(x => x.id === postId);
        if (idx !== -1 && res.post) { cache.posts[idx] = normalizePost(res.post); writeSessionCache(); }
      })
      .catch(() => {});
    return { post: p, comment };
  }
  async function createPostAsync({ image, caption, hashtags, category }) {
    const res = await apiFetch('/posts', { method: 'POST', body: { image, caption, hashtags, category } });
    const post = normalizePost(res.post);
    cache.posts.unshift(post);
    writeSessionCache();
    return post;
  }
  async function updatePostAsync(postId, patch) {
    const res = await apiFetch(`/posts/${encodeURIComponent(postId)}`, { method: 'PATCH', body: patch });
    const post = normalizePost(res.post);
    const idx = cache.posts.findIndex(x => x.id === postId);
    if (idx !== -1) cache.posts[idx] = post;
    writeSessionCache();
    return post;
  }
  function deletePost(postId) {
    cache.posts = cache.posts.filter(x => x.id !== postId);
    writeSessionCache();
    apiFetch(`/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' }).catch(() => {});
    return true;
  }

  // ---- Interests ----
  function getInterests() { return cache.user ? (cache.user.interests || []) : []; }
  function setInterests(list) {
    if (cache.user) { cache.user.interests = list; writeSessionCache(); }
    apiFetch('/users/me', { method: 'PATCH', body: { interests: list } }).catch(() => {});
    return list;
  }

  // ---- Stories ----
  function getStories() { return cache.stories; }
  function markStorySeen(storyId) {
    const st = cache.stories.find(x => x.id === storyId);
    if (st) { st.seen = true; writeSessionCache(); }
    apiFetch(`/stories/${encodeURIComponent(storyId)}/seen`, { method: 'POST' }).catch(() => {});
  }

  // ---- Messaging (Real Registered Users Only — always confirmed by Supabase) ----
  function getConversations() { return cache.conversations; }
  async function refreshConversationsAsync() {
    const res = await apiFetch('/messages/conversations');
    cache.conversations = (res.conversations || []).map(normalizeConversation);
    cache.loaded.conversations = true;
    writeSessionCache();
    return cache.conversations;
  }
  async function sendMessageAsync(convId, { text, image, recipientId }) {
    const endpoint = convId
      ? `/messages/conversations/${encodeURIComponent(convId)}/messages`
      : '/messages/conversations';
    const body = convId
      ? { text: (text || '').trim(), image: image || null }
      : { recipientId, text: (text || '').trim(), image: image || null };
    const res = await apiFetch(endpoint, { method: 'POST', body });
    if (res.conversation) {
      const normalized = normalizeConversation(res.conversation);
      const idx = cache.conversations.findIndex(c => c.id === normalized.id);
      if (idx !== -1) cache.conversations[idx] = normalized;
      else cache.conversations.unshift(normalized);
      writeSessionCache();
      return normalized;
    }
    return null;
  }
  function sendMessage(convId, payload) {
    return sendMessageAsync(convId, payload);
  }
  async function refreshNotificationsAsync() {
    const res = await apiFetch('/notifications');
    cache.notifications = (res.notifications || []).map(n => ({
      id: n.id,
      type: n.type,
      userId: n.actor ? n.actor.id : '',
      actor: n.actor ? normalizeUser(n.actor) : null,
      postId: n.postId || null,
      text: n.text,
      time: n.createdAt ? new Date(n.createdAt).toLocaleDateString() : '',
      read: Boolean(n.read)
    }));
    cache.loaded.notifications = true;
    writeSessionCache();
    return cache.notifications;
  }
  function markConversationRead(convId) {
    const conv = cache.conversations.find(c => c.id === convId);
    if (conv) { conv.unread = 0; writeSessionCache(); }
    apiFetch(`/messages/conversations/${encodeURIComponent(convId)}`).catch(() => {});
  }
  function toggleBlockConversation(convId) {
    const conv = cache.conversations.find(c => c.id === convId);
    if (!conv) return null;
    conv.blocked = !conv.blocked;
    writeSessionCache();
    if (conv.userId) apiFetch(`/users/${encodeURIComponent(conv.userId)}/block`, { method: 'POST' }).catch(() => {});
    return conv;
  }
  function reportUserRemote(userId, reason = 'spam', details = '') {
    return apiFetch(`/users/${encodeURIComponent(userId)}/report`, { method: 'POST', body: { reason, details } });
  }
  function acceptMessageRequest(convId) {
    const conv = cache.conversations.find(c => c.id === convId);
    if (conv) { conv.isRequest = false; conv.status = 'accepted'; writeSessionCache(); }
    apiFetch(`/messages/conversations/${encodeURIComponent(convId)}/accept`, { method: 'POST' }).catch(() => {});
    return conv;
  }
  function deleteConversation(convId) {
    cache.conversations = cache.conversations.filter(c => c.id !== convId);
    writeSessionCache();
    apiFetch(`/messages/conversations/${encodeURIComponent(convId)}/decline`, { method: 'POST' }).catch(() => {});
    return true;
  }

  // ---- Notifications ----
  function getNotifications() { return cache.notifications; }
  function markAllNotificationsRead() {
    cache.notifications.forEach(n => { n.read = true; });
    writeSessionCache();
    apiFetch('/notifications/read-all', { method: 'PATCH' }).catch(() => {});
  }
  function getUnreadCounts() {
    return {
      messages: cache.conversations.reduce((sum, c) => sum + (c.unread || 0), 0),
      notifications: cache.notifications.filter(n => !n.read).length
    };
  }

  return {
    API_BASE,
    ready,
    preloadSessionCache,
    isAuthenticated,
    isRealAuth: isAuthenticated,
    apiFetch,
    registerRemote,
    loginRemote,
    logoutRemote,
    uploadImageFile,
    reportUserRemote,
    getTheme,
    setTheme,
    getCurrentUser,
    getUsers,
    getSampleCreators,
    getSampleCreatorByHandle,
    toggleSampleFollow,
    getPracticeConversations,
    sendPracticeMessage,
    markPracticeRead,
    getUserById,
    getUserByHandle,
    isFollowing,
    getFollowStatus,
    toggleFollow,
    toggleFollowAsync,
    getFollowRequestsAsync,
    acceptFollowRequestAsync,
    declineFollowRequestAsync,
    fetchFreshProfileAsync,
    updateProfileAsync,
    getPosts,
    getPostById,
    toggleLike,
    setLikeTrue,
    toggleBookmark,
    addComment,
    createPostAsync,
    updatePostAsync,
    deletePost,
    getInterests,
    setInterests,
    getStories,
    markStorySeen,
    getConversations,
    refreshConversationsAsync,
    sendMessage,
    sendMessageAsync,
    markConversationRead,
    toggleBlockConversation,
    acceptMessageRequest,
    deleteConversation,
    getNotifications,
    refreshNotificationsAsync,
    markAllNotificationsRead,
    getUnreadCounts,
    getPreferences,
    updatePreferences,
    makeInitialsAvatar
  };
})();
