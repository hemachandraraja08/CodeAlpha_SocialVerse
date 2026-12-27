'use strict';

const { store } = require('../data/mockStore');
const { isSupabaseMode } = require('../middleware/auth');
const { mapSupabaseError } = require('../services/supabaseService');
const AppError = require('../utils/AppError');

async function listNotifications(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { data: rows, error } = await req.supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', req.user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) return next(mapSupabaseError(error));
      const actorIds = [...new Set((rows || []).map(r => r.actor_id))];
      const { data: actors } = actorIds.length
        ? await req.supabase.from('profiles').select('id,name,handle,avatar_url').in('id', actorIds)
        : { data: [] };
      const actorMap = new Map((actors || []).map(a => [a.id, a]));

      const items = (rows || []).map(n => {
        const a = actorMap.get(n.actor_id);
        return {
          id: n.id,
          type: n.type,
          postId: n.post_id,
          text: n.text,
          read: Boolean(n.is_read),
          createdAt: n.created_at,
          actor: a ? { id: a.id, name: a.name, handle: a.handle, avatar: a.avatar_url || null } : null
        };
      });
      return res.json({
        notifications: items,
        unreadCount: items.filter(i => !i.read).length
      });
    }

    const items = store.notifications
      .filter(n => n.recipientId === req.user.id)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(n => {
        const actor = store.users.find(u => u.id === n.actorId);
        return {
          ...n,
          actor: actor ? { id: actor.id, name: actor.name, handle: actor.handle, avatar: actor.avatar } : null
        };
      });
    return res.json({
      notifications: items,
      unreadCount: items.filter(i => !i.read).length
    });
  } catch (err) {
    return next(err);
  }
}

async function markRead(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { data, error } = await req.supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', req.params.id)
        .eq('recipient_id', req.user.id)
        .select('*')
        .maybeSingle();
      if (error) return next(mapSupabaseError(error));
      if (!data) return next(new AppError(404, 'Notification not found.', 'NOT_FOUND'));
      return res.json({ notification: data });
    }

    const n = store.notifications.find(x => x.id === req.params.id);
    if (!n) return next(new AppError(404, 'Notification not found.', 'NOT_FOUND'));
    if (n.recipientId !== req.user.id) return next(new AppError(403, 'Not authorized.', 'FORBIDDEN'));
    n.read = true;
    return res.json({ notification: n });
  } catch (err) {
    return next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { error } = await req.supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('recipient_id', req.user.id)
        .eq('is_read', false);
      if (error) return next(mapSupabaseError(error));
      return res.json({ message: 'All notifications marked as read.' });
    }

    store.notifications.forEach(n => {
      if (n.recipientId === req.user.id) n.read = true;
    });
    return res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listNotifications, markRead, markAllRead };
