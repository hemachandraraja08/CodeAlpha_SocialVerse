'use strict';

const AppError = require('../utils/AppError');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function orderPair(a, b) {
  return a < b ? [a, b] : [b, a];
}

function mapSupabaseError(err, fallback = 'Database operation failed') {
  if (!err) return new AppError(500, fallback, 'DB_ERROR');
  if (err.code === '23505') return new AppError(409, 'Resource already exists.', 'DUPLICATE_ENTRY');
  if (err.code === '22P02') return new AppError(400, 'Invalid identifier format.', 'INVALID_ID');
  if (err.code === '42501') return new AppError(403, 'Permission denied by database security policy.', 'RLS_DENIED');
  if (err.code === '23514') return new AppError(400, 'Request violates database constraint.', 'CONSTRAINT_ERROR');
  if (err.code === 'PGRST116') return new AppError(404, 'Requested resource was not found.', 'NOT_FOUND');
  return new AppError(500, err.message || fallback, 'DB_ERROR');
}

function formatProfile(p, viewerId = null, stats = {}, includeEmail = false, email = null) {
  if (!p) return null;
  const dto = {
    id: p.id,
    name: p.name,
    handle: p.handle,
    avatar: p.avatar_url || null,
    cover: p.cover_url || null,
    bio: p.bio || '',
    location: p.location || '',
    website: p.website || '',
    verified: Boolean(p.verified),
    isPrivate: Boolean(p.is_private),
    interests: p.interests || [],
    followers: stats.followers || 0,
    following: stats.following || 0,
    postCount: stats.postCount || 0,
    followStatus: stats.followStatus || 'none',
    isFollowing: stats.followStatus === 'accepted',
    createdAt: p.created_at
  };
  if (includeEmail && (email || viewerId === p.id)) dto.email = email;
  return dto;
}

async function getProfileWithStats(supabase, profileRow, viewerId = null, email = null) {
  if (!profileRow) return null;
  const [followersRes, followingRes, postsRes, relRes] = await Promise.all([
    supabase.from('followers').select('follower_id', { count: 'exact', head: true }).eq('following_id', profileRow.id).eq('status', 'accepted'),
    supabase.from('followers').select('following_id', { count: 'exact', head: true }).eq('follower_id', profileRow.id).eq('status', 'accepted'),
    supabase.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', profileRow.id),
    viewerId && viewerId !== profileRow.id
      ? supabase.from('followers').select('status').eq('follower_id', viewerId).eq('following_id', profileRow.id).maybeSingle()
      : Promise.resolve({ data: null })
  ]);

  return formatProfile(
    profileRow,
    viewerId,
    {
      followers: followersRes.count || 0,
      following: followingRes.count || 0,
      postCount: postsRes.count || 0,
      followStatus: relRes.data ? relRes.data.status : 'none'
    },
    Boolean(email),
    email
  );
}

async function hydratePosts(supabase, rows, viewerId = null) {
  if (!rows || !rows.length) return [];
  const postIds = rows.map(r => r.id);
  const authorIds = [...new Set(rows.map(r => r.author_id))];

  const [profilesRes, likesRes, commentsRes, savedRes] = await Promise.all([
    supabase.from('profiles').select('id,name,handle,avatar_url,verified,is_private').in('id', authorIds),
    supabase.from('likes').select('post_id,user_id').in('post_id', postIds),
    supabase.from('comments').select('id,post_id,user_id,text,created_at').in('post_id', postIds).order('created_at', { ascending: true }),
    viewerId
      ? supabase.from('saved_posts').select('post_id').eq('user_id', viewerId).in('post_id', postIds)
      : Promise.resolve({ data: [] })
  ]);

  const commentUserIds = [...new Set((commentsRes.data || []).map(c => c.user_id))];
  const missingUserIds = commentUserIds.filter(id => !authorIds.includes(id));
  let extraProfiles = [];
  if (missingUserIds.length) {
    const extra = await supabase.from('profiles').select('id,name,handle,avatar_url,verified,is_private').in('id', missingUserIds);
    extraProfiles = extra.data || [];
  }

  const profileMap = new Map();
  [...(profilesRes.data || []), ...extraProfiles].forEach(p => profileMap.set(p.id, p));

  const likesByPost = new Map();
  (likesRes.data || []).forEach(l => {
    if (!likesByPost.has(l.post_id)) likesByPost.set(l.post_id, []);
    likesByPost.get(l.post_id).push(l.user_id);
  });

  const commentsByPost = new Map();
  (commentsRes.data || []).forEach(c => {
    if (!commentsByPost.has(c.post_id)) commentsByPost.set(c.post_id, []);
    const cu = profileMap.get(c.user_id);
    commentsByPost.get(c.post_id).push({
      id: c.id,
      userId: c.user_id,
      user: cu ? { id: cu.id, name: cu.name, handle: cu.handle, avatar: cu.avatar_url || null } : null,
      text: c.text,
      createdAt: c.created_at
    });
  });

  const savedSet = new Set((savedRes.data || []).map(s => s.post_id));

  return rows.map(p => {
    const author = profileMap.get(p.author_id);
    const likers = likesByPost.get(p.id) || [];
    return {
      id: p.id,
      authorId: p.author_id,
      author: author
        ? {
            id: author.id,
            name: author.name,
            handle: author.handle,
            avatar: author.avatar_url || null,
            verified: Boolean(author.verified),
            isPrivate: Boolean(author.is_private)
          }
        : null,
      category: p.category,
      image: p.image_url,
      caption: p.caption,
      hashtags: p.hashtags || [],
      likes: likers.length,
      likedByMe: viewerId ? likers.includes(viewerId) : false,
      bookmarkedByMe: savedSet.has(p.id),
      comments: commentsByPost.get(p.id) || [],
      createdAt: p.created_at,
      updatedAt: p.updated_at
    };
  });
}

async function hydrateConversation(supabase, conv, viewerId) {
  const otherId = conv.participant_a === viewerId ? conv.participant_b : conv.participant_a;
  const [otherRes, msgsRes] = await Promise.all([
    supabase.from('profiles').select('id,name,handle,avatar_url,verified').eq('id', otherId).maybeSingle(),
    supabase.from('messages').select('id,sender_id,text,image_url,read_at,created_at').eq('conversation_id', conv.id).order('created_at', { ascending: true })
  ]);

  const msgs = msgsRes.data || [];
  const other = otherRes.data;
  const unread = msgs.filter(m => m.sender_id !== viewerId && !m.read_at).length;
  const last = msgs[msgs.length - 1] || null;

  return {
    id: conv.id,
    status: conv.status,
    isRequest: conv.status === 'pending' && conv.initiator_id !== viewerId,
    initiatorId: conv.initiator_id,
    otherUser: other
      ? { id: other.id, name: other.name, handle: other.handle, avatar: other.avatar_url || null, verified: Boolean(other.verified) }
      : null,
    unread,
    lastMessage: last
      ? { id: last.id, senderId: last.sender_id, text: last.text, image: last.image_url || null, createdAt: last.created_at }
      : null,
    messages: msgs.map(m => ({
      id: m.id,
      senderId: m.sender_id,
      fromMe: m.sender_id === viewerId,
      text: m.text,
      image: m.image_url || null,
      readAt: m.read_at,
      createdAt: m.created_at
    }))
  };
}

module.exports = {
  UUID_RE,
  orderPair,
  mapSupabaseError,
  formatProfile,
  getProfileWithStats,
  hydratePosts,
  hydrateConversation
};
