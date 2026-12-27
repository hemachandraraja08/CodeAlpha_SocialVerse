'use strict';

const crypto = require('crypto');
const { store } = require('../data/mockStore');
const { isSupabaseMode } = require('../middleware/auth');
const { isBlockedBetween, sanitizeConversation } = require('../services/serializers');
const { orderPair, mapSupabaseError, hydrateConversation } = require('../services/supabaseService');
const AppError = require('../utils/AppError');

async function listConversations(req, res, next) {
  try {
    const viewerId = req.user.id;
    if (isSupabaseMode()) {
      const { data: rows, error } = await req.supabase
        .from('conversations')
        .select('*')
        .neq('status', 'declined')
        .order('updated_at', { ascending: false });
      if (error) return next(mapSupabaseError(error));
      const conversations = await Promise.all((rows || []).map(c => hydrateConversation(req.supabase, c, viewerId)));
      return res.json({ conversations });
    }

    const list = store.conversations
      .filter(c => c.participants.includes(viewerId) && c.status !== 'declined')
      .map(c => sanitizeConversation(c, viewerId));
    return res.json({ conversations: list });
  } catch (err) {
    return next(err);
  }
}

async function getConversation(req, res, next) {
  try {
    const viewerId = req.user.id;
    if (isSupabaseMode()) {
      const { data: conv, error } = await req.supabase
        .from('conversations')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();
      if (error) return next(mapSupabaseError(error));
      if (!conv) return next(new AppError(404, 'Conversation not found or unauthorized.', 'NOT_FOUND'));

      await req.supabase
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('conversation_id', conv.id)
        .neq('sender_id', viewerId)
        .is('read_at', null);

      return res.json({ conversation: await hydrateConversation(req.supabase, conv, viewerId) });
    }

    const conv = store.conversations.find(c => c.id === req.params.id);
    if (!conv) return next(new AppError(404, 'Conversation not found.', 'NOT_FOUND'));
    if (!conv.participants.includes(viewerId)) {
      return next(new AppError(403, 'You are not a participant in this conversation.', 'FORBIDDEN'));
    }
    conv.messages.forEach(m => {
      if (!m.readBy.includes(viewerId)) m.readBy.push(viewerId);
    });
    return res.json({ conversation: sanitizeConversation(conv, viewerId) });
  } catch (err) {
    return next(err);
  }
}

async function sendMessage(req, res, next) {
  try {
    const senderId = req.user.id;
    const { text, image, recipientId } = req.body;

    if (isSupabaseMode()) {
      let conv = null;
      if (req.params.id) {
        const { data, error } = await req.supabase
          .from('conversations')
          .select('*')
          .eq('id', req.params.id)
          .maybeSingle();
        if (error) return next(mapSupabaseError(error));
        if (!data) return next(new AppError(404, 'Conversation not found or unauthorized.', 'NOT_FOUND'));
        conv = data;
        if (conv.status === 'pending' && conv.initiator_id !== senderId) {
          return next(new AppError(403, 'Accept the message request before replying.', 'REQUEST_PENDING'));
        }
      } else {
        if (!recipientId) {
          return next(new AppError(400, 'recipientId is required to start a new conversation.', 'VALIDATION_ERROR'));
        }
        if (recipientId === senderId) {
          return next(new AppError(400, 'You cannot message yourself.', 'INVALID_ACTION'));
        }
        const [pa, pb] = orderPair(senderId, recipientId);
        const { data: existing } = await req.supabase
          .from('conversations')
          .select('*')
          .eq('participant_a', pa)
          .eq('participant_b', pb)
          .maybeSingle();

        if (existing) {
          conv = existing;
        } else {
          const { data: created, error: cErr } = await req.supabase
            .from('conversations')
            .insert({ participant_a: pa, participant_b: pb, initiator_id: senderId, status: 'pending' })
            .select('*')
            .single();
          if (cErr) return next(mapSupabaseError(cErr));
          conv = created;
          await req.supabase.from('notifications').insert({
            recipient_id: recipientId,
            actor_id: senderId,
            type: 'message_request',
            text: 'sent you a message request'
          });
        }
      }

      const { data: msg, error: mErr } = await req.supabase
        .from('messages')
        .insert({
          conversation_id: conv.id,
          sender_id: senderId,
          text: text || '',
          image_url: image || null
        })
        .select('*')
        .single();
      if (mErr) return next(mapSupabaseError(mErr));

      return res.status(201).json({
        message: { ...msg, fromMe: true },
        conversation: await hydrateConversation(req.supabase, conv, senderId)
      });
    }

    // Memory mode fallback
    let conv = null;
    if (req.params.id) {
      conv = store.conversations.find(c => c.id === req.params.id);
      if (!conv) return next(new AppError(404, 'Conversation not found.', 'NOT_FOUND'));
      if (!conv.participants.includes(senderId)) {
        return next(new AppError(403, 'You are not authorized to message in this conversation.', 'FORBIDDEN'));
      }
      if (conv.status === 'pending' && conv.initiatorId !== senderId) {
        return next(new AppError(403, 'Accept the message request before replying.', 'REQUEST_PENDING'));
      }
    } else {
      if (!recipientId) {
        return next(new AppError(400, 'recipientId is required to start a new conversation.', 'VALIDATION_ERROR'));
      }
      if (recipientId === senderId) {
        return next(new AppError(400, 'You cannot message yourself.', 'INVALID_ACTION'));
      }
      const recipient = store.users.find(u => u.id === recipientId);
      if (!recipient) return next(new AppError(404, 'Recipient not found.', 'USER_NOT_FOUND'));

      conv = store.conversations.find(
        c => c.participants.includes(senderId) && c.participants.includes(recipientId)
      );
      if (!conv) {
        conv = {
          id: `conv_${crypto.randomBytes(5).toString('hex')}`,
          participants: [senderId, recipientId],
          initiatorId: senderId,
          status: 'pending',
          messages: []
        };
        store.conversations.unshift(conv);
        store.notifications.unshift({
          id: `n_${crypto.randomBytes(5).toString('hex')}`,
          recipientId,
          actorId: senderId,
          type: 'message_request',
          postId: null,
          text: 'sent you a message request',
          read: false,
          createdAt: Date.now()
        });
      }
    }

    const otherId = conv.participants.find(id => id !== senderId);
    if (isBlockedBetween(senderId, otherId)) {
      return next(new AppError(403, 'Messaging is unavailable because a block is active.', 'USER_BLOCKED'));
    }

    const msg = {
      id: `m_${crypto.randomBytes(5).toString('hex')}`,
      senderId,
      text: text || '',
      image: image || null,
      readBy: [senderId],
      createdAt: Date.now()
    };
    conv.messages.push(msg);

    return res.status(201).json({
      message: { ...msg, fromMe: true },
      conversation: sanitizeConversation(conv, senderId)
    });
  } catch (err) {
    return next(err);
  }
}

async function acceptRequest(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { data: conv, error } = await req.supabase
        .from('conversations')
        .update({ status: 'accepted' })
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle();
      if (error) return next(mapSupabaseError(error));
      if (!conv) return next(new AppError(403, 'Only the recipient can accept this message request.', 'FORBIDDEN'));
      return res.json({ conversation: await hydrateConversation(req.supabase, conv, req.user.id) });
    }

    const conv = store.conversations.find(c => c.id === req.params.id);
    if (!conv) return next(new AppError(404, 'Conversation not found.', 'NOT_FOUND'));
    if (!conv.participants.includes(req.user.id)) return next(new AppError(403, 'Not authorized.', 'FORBIDDEN'));
    if (conv.initiatorId === req.user.id) {
      return next(new AppError(403, 'Only the recipient can accept a message request.', 'FORBIDDEN'));
    }
    conv.status = 'accepted';
    return res.json({ conversation: sanitizeConversation(conv, req.user.id) });
  } catch (err) {
    return next(err);
  }
}

async function declineRequest(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { data, error } = await req.supabase
        .from('conversations')
        .update({ status: 'declined' })
        .eq('id', req.params.id)
        .select('id')
        .maybeSingle();
      if (error) return next(mapSupabaseError(error));
      if (!data) return next(new AppError(403, 'Not authorized to decline this request.', 'FORBIDDEN'));
      return res.json({ message: 'Message request declined.' });
    }

    const conv = store.conversations.find(c => c.id === req.params.id);
    if (!conv) return next(new AppError(404, 'Conversation not found.', 'NOT_FOUND'));
    if (!conv.participants.includes(req.user.id)) return next(new AppError(403, 'Not authorized.', 'FORBIDDEN'));
    conv.status = 'declined';
    return res.json({ message: 'Message request declined.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listConversations,
  getConversation,
  sendMessage,
  acceptRequest,
  declineRequest
};
