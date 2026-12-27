'use strict';

const crypto = require('crypto');
const { store } = require('../data/mockStore');
const { isSupabaseMode } = require('../middleware/auth');
const {
  isBlockedBetween,
  canViewPrivateProfile,
  sanitizeUser,
  sanitizePost
} = require('../services/serializers');
const {
  UUID_RE,
  mapSupabaseError,
  getProfileWithStats,
  formatProfile,
  hydratePosts
} = require('../services/supabaseService');
const AppError = require('../utils/AppError');

async function listUsers(req, res, next) {
  try {
    const viewerId = req.user ? req.user.id : null;

    if (isSupabaseMode()) {
      const { data: rows, error } = await req.supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) return next(mapSupabaseError(error));
      const profiles = rows || [];
      if (!profiles.length) return res.json({ users: [] });

      const ids = profiles.map(p => p.id);
      const [followsRes, postsRes] = await Promise.all([
        req.supabase.from('followers').select('follower_id,following_id,status'),
        req.supabase.from('posts').select('author_id').in('author_id', ids)
      ]);

      const followerCount = new Map();
      const followingCount = new Map();
      const viewerStatus = new Map();
      (followsRes.data || []).forEach(f => {
        if (f.status === 'accepted') {
          followerCount.set(f.following_id, (followerCount.get(f.following_id) || 0) + 1);
          followingCount.set(f.follower_id, (followingCount.get(f.follower_id) || 0) + 1);
        }
        if (viewerId && f.follower_id === viewerId) {
          viewerStatus.set(f.following_id, f.status);
        }
      });

      const postCountMap = new Map();
      (postsRes.data || []).forEach(p => {
        postCountMap.set(p.author_id, (postCountMap.get(p.author_id) || 0) + 1);
      });

      return res.json({
        users: profiles.map(row => formatProfile(row, viewerId, {
          followers: followerCount.get(row.id) || 0,
          following: followingCount.get(row.id) || 0,
          postCount: postCountMap.get(row.id) || 0,
          followStatus: viewerStatus.get(row.id) || 'none'
        }))
      });
    }

    const users = store.users
      .filter(u => !isBlockedBetween(viewerId, u.id))
      .map(u => sanitizeUser(u, viewerId));
    return res.json({ users });
  } catch (err) {
    return next(err);
  }
}

async function getProfile(req, res, next) {
  try {
    const rawKey = req.params.idOrHandle;
    const cleanHandle = rawKey.replace(/^@/, '').toLowerCase();
    const viewerId = req.user ? req.user.id : null;

    if (isSupabaseMode()) {
      let query = req.supabase.from('profiles').select('*');
      query = UUID_RE.test(rawKey) ? query.eq('id', rawKey) : query.eq('handle', cleanHandle);
      const { data: row, error } = await query.maybeSingle();
      if (error) return next(mapSupabaseError(error));
      if (!row) return next(new AppError(404, 'User not found or unavailable.', 'USER_NOT_FOUND'));

      // RLS automatically enforces private profile & block visibility on posts
      const { data: postRows, error: pErr } = await req.supabase
        .from('posts')
        .select('*')
        .eq('author_id', row.id)
        .order('created_at', { ascending: false });
      if (pErr) return next(mapSupabaseError(pErr));

      const user = await getProfileWithStats(
        req.supabase,
        row,
        viewerId,
        viewerId === row.id ? req.user.email : null
      );
      const canViewPosts = !row.is_private || viewerId === row.id || user.isFollowing;
      const posts = await hydratePosts(req.supabase, postRows || [], viewerId);
      return res.json({ user, canViewPosts, posts });
    }

    const user = store.users.find(u => u.id === rawKey || u.handle.toLowerCase() === cleanHandle);
    if (!user) return next(new AppError(404, 'User not found.', 'USER_NOT_FOUND'));
    if (viewerId && isBlockedBetween(viewerId, user.id)) {
      return next(new AppError(403, 'This profile is unavailable.', 'USER_BLOCKED'));
    }

    const canViewPosts = canViewPrivateProfile(viewerId, user);
    const posts = canViewPosts
      ? store.posts
          .filter(p => p.authorId === user.id)
          .sort((a, b) => b.createdAt - a.createdAt)
          .map(p => sanitizePost(p, viewerId))
      : [];

    return res.json({
      user: sanitizeUser(user, viewerId, { includePrivateEmail: viewerId === user.id }),
      canViewPosts,
      posts
    });
  } catch (err) {
    return next(err);
  }
}

async function updateMyProfile(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const patch = {};
      if (req.body.name !== undefined) patch.name = req.body.name;
      if (req.body.handle !== undefined) patch.handle = req.body.handle.toLowerCase();
      if (req.body.bio !== undefined) patch.bio = req.body.bio;
      if (req.body.location !== undefined) patch.location = req.body.location;
      if (req.body.website !== undefined) patch.website = req.body.website;
      if (req.body.avatar !== undefined) patch.avatar_url = req.body.avatar;
      if (req.body.isPrivate !== undefined) patch.is_private = req.body.isPrivate;
      if (req.body.interests !== undefined) patch.interests = req.body.interests;

      const { data: row, error } = await req.supabase
        .from('profiles')
        .update(patch)
        .eq('id', req.user.id)
        .select('*')
        .single();
      if (error) return next(mapSupabaseError(error));

      const user = await getProfileWithStats(req.supabase, row, req.user.id, req.user.email);
      return res.json({ user });
    }

    const user = req.user;
    const { handle } = req.body;
    if (handle && handle.toLowerCase() !== user.handle.toLowerCase()) {
      const taken = store.users.some(u => u.id !== user.id && u.handle.toLowerCase() === handle.toLowerCase());
      if (taken) return next(new AppError(409, 'This username is already taken.', 'HANDLE_EXISTS'));
      user.handle = handle.toLowerCase();
    }
    ['name', 'bio', 'location', 'website', 'avatar', 'isPrivate', 'interests'].forEach(field => {
      if (req.body[field] !== undefined) user[field] = req.body[field];
    });
    return res.json({ user: sanitizeUser(user, user.id, { includePrivateEmail: true }) });
  } catch (err) {
    return next(err);
  }
}

async function toggleFollow(req, res, next) {
  try {
    const targetId = req.params.id;
    const viewerId = req.user.id;
    if (targetId === viewerId) {
      return next(new AppError(400, 'You cannot follow yourself.', 'INVALID_ACTION'));
    }

    if (isSupabaseMode()) {
      const { data: target, error: tErr } = await req.supabase
        .from('profiles')
        .select('*')
        .eq('id', targetId)
        .maybeSingle();
      if (tErr) return next(mapSupabaseError(tErr));
      if (!target) return next(new AppError(404, 'User not found or blocked.', 'USER_NOT_FOUND'));

      const { data: existing } = await req.supabase
        .from('followers')
        .select('status')
        .eq('follower_id', viewerId)
        .eq('following_id', targetId)
        .maybeSingle();

      if (existing) {
        const { error: delErr } = await req.supabase
          .from('followers')
          .delete()
          .eq('follower_id', viewerId)
          .eq('following_id', targetId);
        if (delErr) return next(mapSupabaseError(delErr));
        return res.json({
          followStatus: 'none',
          isFollowing: false,
          user: await getProfileWithStats(req.supabase, target, viewerId)
        });
      }

      const status = target.is_private ? 'pending' : 'accepted';
      const { error: insErr } = await req.supabase
        .from('followers')
        .insert({ follower_id: viewerId, following_id: targetId, status });
      if (insErr) return next(mapSupabaseError(insErr));

      await req.supabase.from('notifications').insert({
        recipient_id: targetId,
        actor_id: viewerId,
        type: status === 'pending' ? 'follow_request' : 'follow',
        text: status === 'pending' ? 'requested to follow you' : 'started following you'
      });

      return res.json({
        followStatus: status,
        isFollowing: status === 'accepted',
        user: await getProfileWithStats(req.supabase, target, viewerId)
      });
    }

    const target = store.users.find(u => u.id === targetId);
    if (!target) return next(new AppError(404, 'User not found.', 'USER_NOT_FOUND'));
    if (isBlockedBetween(viewerId, targetId)) {
      return next(new AppError(403, 'Cannot follow a blocked user.', 'USER_BLOCKED'));
    }

    const idx = store.follows.findIndex(f => f.followerId === viewerId && f.followingId === targetId);
    if (idx !== -1) {
      store.follows.splice(idx, 1);
      return res.json({ followStatus: 'none', isFollowing: false, user: sanitizeUser(target, viewerId) });
    }

    const status = target.isPrivate ? 'pending' : 'accepted';
    store.follows.push({ followerId: viewerId, followingId: targetId, status, createdAt: Date.now() });
    store.notifications.unshift({
      id: `n_${crypto.randomBytes(5).toString('hex')}`,
      recipientId: targetId,
      actorId: viewerId,
      type: status === 'pending' ? 'follow_request' : 'follow',
      postId: null,
      text: status === 'pending' ? 'requested to follow you' : 'started following you',
      read: false,
      createdAt: Date.now()
    });

    return res.json({
      followStatus: status,
      isFollowing: status === 'accepted',
      user: sanitizeUser(target, viewerId)
    });
  } catch (err) {
    return next(err);
  }
}

async function toggleBlock(req, res, next) {
  try {
    const targetId = req.params.id;
    const viewerId = req.user.id;
    if (targetId === viewerId) {
      return next(new AppError(400, 'You cannot block yourself.', 'INVALID_ACTION'));
    }

    if (isSupabaseMode()) {
      const { data: existing } = await req.supabase
        .from('blocks')
        .select('blocked_id')
        .eq('blocker_id', viewerId)
        .eq('blocked_id', targetId)
        .maybeSingle();

      if (existing) {
        const { error } = await req.supabase
          .from('blocks')
          .delete()
          .eq('blocker_id', viewerId)
          .eq('blocked_id', targetId);
        if (error) return next(mapSupabaseError(error));
        return res.json({ blocked: false, message: 'User unblocked.' });
      }

      const { error: insErr } = await req.supabase
        .from('blocks')
        .insert({ blocker_id: viewerId, blocked_id: targetId });
      if (insErr) return next(mapSupabaseError(insErr));

      // Remove follow links in both directions
      await Promise.all([
        req.supabase.from('followers').delete().eq('follower_id', viewerId).eq('following_id', targetId),
        req.supabase.from('followers').delete().eq('follower_id', targetId).eq('following_id', viewerId)
      ]);
      return res.json({ blocked: true, message: 'User blocked.' });
    }

    const target = store.users.find(u => u.id === targetId);
    if (!target) return next(new AppError(404, 'User not found.', 'USER_NOT_FOUND'));

    const idx = store.blocks.findIndex(b => b.blockerId === viewerId && b.blockedId === targetId);
    if (idx !== -1) {
      store.blocks.splice(idx, 1);
      return res.json({ blocked: false, message: 'User unblocked.' });
    }

    store.blocks.push({ blockerId: viewerId, blockedId: targetId, createdAt: Date.now() });
    for (let i = store.follows.length - 1; i >= 0; i -= 1) {
      const f = store.follows[i];
      if (
        (f.followerId === viewerId && f.followingId === targetId) ||
        (f.followerId === targetId && f.followingId === viewerId)
      ) {
        store.follows.splice(i, 1);
      }
    }
    return res.json({ blocked: true, message: 'User blocked.' });
  } catch (err) {
    return next(err);
  }
}

async function reportUser(req, res, next) {
  try {
    const targetId = req.params.id;

    if (isSupabaseMode()) {
      const { data, error } = await req.supabase
        .from('reports')
        .insert({
          reporter_id: req.user.id,
          target_user_id: targetId,
          reason: req.body.reason,
          details: req.body.details || ''
        })
        .select('id')
        .single();
      if (error) return next(mapSupabaseError(error));
      return res.status(201).json({ message: 'Report submitted for review.', reportId: data.id });
    }

    const target = store.users.find(u => u.id === targetId);
    if (!target) return next(new AppError(404, 'User not found.', 'USER_NOT_FOUND'));

    const report = {
      id: `rep_${crypto.randomBytes(5).toString('hex')}`,
      reporterId: req.user.id,
      targetUserId: targetId,
      reason: req.body.reason,
      details: req.body.details || '',
      createdAt: Date.now()
    };
    store.reports.push(report);
    return res.status(201).json({ message: 'Report submitted for review.', reportId: report.id });
  } catch (err) {
    return next(err);
  }
}

async function listFollowRequests(req, res, next) {
  try {
    const viewerId = req.user.id;
    if (isSupabaseMode()) {
      const { data: rows, error } = await req.supabase
        .from('followers')
        .select('follower_id, created_at')
        .eq('following_id', viewerId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });
      if (error) return next(mapSupabaseError(error));
      const ids = (rows || []).map(r => r.follower_id);
      if (!ids.length) return res.json({ requests: [] });

      const { data: profiles, error: pErr } = await req.supabase
        .from('profiles')
        .select('id,name,handle,avatar_url,verified,is_private')
        .in('id', ids);
      if (pErr) return next(mapSupabaseError(pErr));
      const pMap = new Map((profiles || []).map(p => [p.id, p]));

      const requests = (rows || [])
        .map(r => {
          const p = pMap.get(r.follower_id);
          if (!p) return null;
          return {
            followerId: r.follower_id,
            createdAt: r.created_at,
            user: formatProfile(p, viewerId)
          };
        })
        .filter(Boolean);
      return res.json({ requests });
    }

    const pending = store.follows.filter(f => f.followingId === viewerId && f.status === 'pending');
    const requests = pending
      .map(f => {
        const u = store.users.find(x => x.id === f.followerId);
        return u ? { followerId: f.followerId, createdAt: f.createdAt, user: sanitizeUser(u, viewerId) } : null;
      })
      .filter(Boolean);
    return res.json({ requests });
  } catch (err) {
    return next(err);
  }
}

async function acceptFollowRequest(req, res, next) {
  try {
    const viewerId = req.user.id;
    const followerId = req.params.followerId;
    if (isSupabaseMode()) {
      const { data, error } = await req.supabase
        .from('followers')
        .update({ status: 'accepted' })
        .eq('follower_id', followerId)
        .eq('following_id', viewerId)
        .eq('status', 'pending')
        .select('*')
        .maybeSingle();
      if (error) return next(mapSupabaseError(error));
      if (!data) return next(new AppError(404, 'Pending follow request not found.', 'NOT_FOUND'));

      // Mark corresponding follow_request notification read
      await req.supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('recipient_id', viewerId)
        .eq('actor_id', followerId)
        .eq('type', 'follow_request');

      // Notify requester that they were accepted
      await req.supabase.from('notifications').insert({
        recipient_id: followerId,
        actor_id: viewerId,
        type: 'follow',
        text: 'accepted your follow request'
      });

      return res.json({ status: 'accepted', followerId });
    }

    const rel = store.follows.find(
      f => f.followerId === followerId && f.followingId === viewerId && f.status === 'pending'
    );
    if (!rel) return next(new AppError(404, 'Pending follow request not found.', 'NOT_FOUND'));
    rel.status = 'accepted';
    return res.json({ status: 'accepted', followerId });
  } catch (err) {
    return next(err);
  }
}

async function declineFollowRequest(req, res, next) {
  try {
    const viewerId = req.user.id;
    const followerId = req.params.followerId;
    if (isSupabaseMode()) {
      const { error } = await req.supabase
        .from('followers')
        .delete()
        .eq('follower_id', followerId)
        .eq('following_id', viewerId)
        .eq('status', 'pending');
      if (error) return next(mapSupabaseError(error));

      await req.supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('recipient_id', viewerId)
        .eq('actor_id', followerId)
        .eq('type', 'follow_request');

      return res.json({ status: 'declined', followerId });
    }

    const idx = store.follows.findIndex(
      f => f.followerId === followerId && f.followingId === viewerId && f.status === 'pending'
    );
    if (idx !== -1) store.follows.splice(idx, 1);
    return res.json({ status: 'declined', followerId });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listUsers,
  getProfile,
  updateMyProfile,
  toggleFollow,
  listFollowRequests,
  acceptFollowRequest,
  declineFollowRequest,
  toggleBlock,
  reportUser
};
