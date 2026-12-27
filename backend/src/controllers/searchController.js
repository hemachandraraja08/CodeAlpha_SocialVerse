'use strict';

const { store } = require('../data/mockStore');
const { isSupabaseMode } = require('../middleware/auth');
const { isBlockedBetween, canViewPrivateProfile, sanitizeUser, sanitizePost } = require('../services/serializers');
const { mapSupabaseError, formatProfile, hydratePosts } = require('../services/supabaseService');

async function search(req, res, next) {
  try {
    const viewerId = req.user ? req.user.id : null;
    const raw = String(req.query.q || '').trim().toLowerCase();
    const q = raw.replace(/^#/, '');
    const category = String(req.query.category || 'All');

    if (isSupabaseMode()) {
      let userQuery = req.supabase.from('profiles').select('*').limit(30);
      if (q) {
        const pattern = `%${q}%`;
        userQuery = userQuery.or(`name.ilike.${pattern},handle.ilike.${pattern},bio.ilike.${pattern}`);
      }

      let postQuery = req.supabase.from('posts').select('*').order('created_at', { ascending: false }).limit(50);
      if (category !== 'All') {
        postQuery = postQuery.eq('category', category);
      }

      const [usersRes, postsRes] = await Promise.all([userQuery, postQuery]);
      if (usersRes.error) return next(mapSupabaseError(usersRes.error));
      if (postsRes.error) return next(mapSupabaseError(postsRes.error));

      const hydratedPosts = await hydratePosts(req.supabase, postsRes.data || [], viewerId);
      const filteredPosts = q
        ? hydratedPosts.filter(
            p =>
              p.caption.toLowerCase().includes(q) ||
              p.category.toLowerCase().includes(q) ||
              (p.hashtags || []).some(h => h.toLowerCase().includes(q)) ||
              (p.author && (p.author.name.toLowerCase().includes(q) || p.author.handle.toLowerCase().includes(q)))
          )
        : hydratedPosts;

      return res.json({
        query: raw,
        category,
        users: (usersRes.data || []).map(u => formatProfile(u, viewerId)),
        posts: filteredPosts
      });
    }

    const users = store.users
      .filter(u => !isBlockedBetween(viewerId, u.id))
      .filter(u => {
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.handle.toLowerCase().includes(q) ||
          (u.bio || '').toLowerCase().includes(q)
        );
      })
      .map(u => sanitizeUser(u, viewerId));

    const posts = store.posts
      .filter(p => {
        const author = store.users.find(u => u.id === p.authorId);
        if (!author || isBlockedBetween(viewerId, author.id)) return false;
        if (!canViewPrivateProfile(viewerId, author)) return false;
        if (category !== 'All' && p.category.toLowerCase() !== category.toLowerCase()) return false;
        if (!q) return true;
        return (
          p.caption.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.hashtags || []).some(h => h.toLowerCase().includes(q)) ||
          author.name.toLowerCase().includes(q) ||
          author.handle.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(p => sanitizePost(p, viewerId));

    return res.json({ query: raw, category, users, posts });
  } catch (err) {
    return next(err);
  }
}

module.exports = { search };
