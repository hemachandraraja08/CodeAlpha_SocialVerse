'use strict';

const crypto = require('crypto');
const { store } = require('../data/mockStore');
const { isSupabaseMode } = require('../middleware/auth');
const { isBlockedBetween, canViewPrivateProfile } = require('../services/serializers');
const { mapSupabaseError } = require('../services/supabaseService');
const AppError = require('../utils/AppError');

async function listStories(req, res, next) {
  try {
    const viewerId = req.user ? req.user.id : null;

    if (isSupabaseMode()) {
      const { data: rows, error } = await req.supabase
        .from('stories')
        .select('*')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });
      if (error) return next(mapSupabaseError(error));
      if (!rows || !rows.length) return res.json({ stories: [] });

      const userIds = [...new Set(rows.map(r => r.user_id))];
      const storyIds = rows.map(r => r.id);
      const [profilesRes, viewsRes] = await Promise.all([
        req.supabase.from('profiles').select('id,name,handle,avatar_url').in('id', userIds),
        viewerId
          ? req.supabase.from('story_views').select('story_id').eq('viewer_id', viewerId).in('story_id', storyIds)
          : Promise.resolve({ data: [] })
      ]);

      const profileMap = new Map((profilesRes.data || []).map(p => [p.id, p]));
      const seenSet = new Set((viewsRes.data || []).map(v => v.story_id));

      return res.json({
        stories: rows.map(s => {
          const u = profileMap.get(s.user_id);
          return {
            id: s.id,
            userId: s.user_id,
            user: u ? { id: u.id, name: u.name, handle: u.handle, avatar: u.avatar_url || null } : null,
            image: s.image_url,
            caption: s.caption,
            seen: seenSet.has(s.id),
            createdAt: s.created_at,
            expiresAt: s.expires_at
          };
        })
      });
    }

    const stories = store.stories
      .filter(s => {
        const author = store.users.find(u => u.id === s.userId);
        if (!author || isBlockedBetween(viewerId, author.id)) return false;
        return canViewPrivateProfile(viewerId, author);
      })
      .map(s => {
        const u = store.users.find(x => x.id === s.userId);
        return {
          id: s.id,
          userId: s.userId,
          user: u ? { id: u.id, name: u.name, handle: u.handle, avatar: u.avatar } : null,
          image: s.image,
          caption: s.caption,
          seen: viewerId ? (s.seenBy || []).includes(viewerId) : false,
          createdAt: s.createdAt
        };
      });
    return res.json({ stories });
  } catch (err) {
    return next(err);
  }
}

async function createStory(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { data: story, error } = await req.supabase
        .from('stories')
        .insert({
          user_id: req.user.id,
          image_url: req.body.image,
          caption: req.body.caption || ''
        })
        .select('*')
        .single();
      if (error) return next(mapSupabaseError(error));
      return res.status(201).json({ story });
    }

    const story = {
      id: `s_${crypto.randomBytes(5).toString('hex')}`,
      userId: req.user.id,
      image: req.body.image,
      caption: req.body.caption || '',
      seenBy: [req.user.id],
      createdAt: Date.now()
    };
    store.stories.unshift(story);
    return res.status(201).json({ story });
  } catch (err) {
    return next(err);
  }
}

async function markStorySeen(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { error } = await req.supabase
        .from('story_views')
        .upsert({ story_id: req.params.id, viewer_id: req.user.id }, { onConflict: 'story_id,viewer_id' });
      if (error) return next(mapSupabaseError(error));
      return res.json({ id: req.params.id, seen: true });
    }

    const story = store.stories.find(s => s.id === req.params.id);
    if (!story) return next(new AppError(404, 'Story not found.', 'NOT_FOUND'));
    if (!story.seenBy.includes(req.user.id)) story.seenBy.push(req.user.id);
    return res.json({ id: story.id, seen: true });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listStories, createStory, markStorySeen };
