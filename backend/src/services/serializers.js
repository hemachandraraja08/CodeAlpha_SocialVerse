'use strict';

const { store } = require('../data/mockStore');

function isBlockedBetween(userA, userB) {
  if (!userA || !userB) return false;
  return store.blocks.some(
    b =>
      (b.blockerId === userA && b.blockedId === userB) ||
      (b.blockerId === userB && b.blockedId === userA)
  );
}

function isFollowing(followerId, followingId) {
  if (!followerId || !followingId) return false;
  return store.follows.some(
    f => f.followerId === followerId && f.followingId === followingId && f.status === 'accepted'
  );
}

function getFollowStatus(followerId, followingId) {
  if (!followerId || !followingId) return 'none';
  const rel = store.follows.find(f => f.followerId === followerId && f.followingId === followingId);
  return rel ? rel.status : 'none';
}

function canViewPrivateProfile(viewerId, targetUser) {
  if (!targetUser) return false;
  if (!targetUser.isPrivate) return true;
  if (viewerId && viewerId === targetUser.id) return true;
  return isFollowing(viewerId, targetUser.id);
}

function sanitizeUser(user, viewerId = null, { includePrivateEmail = false } = {}) {
  if (!user) return null;
  const followers = store.follows.filter(f => f.followingId === user.id && f.status === 'accepted').length;
  const following = store.follows.filter(f => f.followerId === user.id && f.status === 'accepted').length;
  const postCount = store.posts.filter(p => p.authorId === user.id).length;

  const dto = {
    id: user.id,
    name: user.name,
    handle: user.handle,
    avatar: user.avatar,
    cover: user.cover,
    bio: user.bio,
    location: user.location,
    website: user.website,
    verified: Boolean(user.verified),
    isPrivate: Boolean(user.isPrivate),
    interests: user.interests || [],
    followers,
    following,
    postCount,
    followStatus: viewerId ? getFollowStatus(viewerId, user.id) : 'none',
    isFollowing: viewerId ? isFollowing(viewerId, user.id) : false,
    createdAt: user.createdAt
  };
  if (includePrivateEmail) dto.email = user.email;
  return dto;
}

function sanitizePost(post, viewerId = null) {
  const author = store.users.find(u => u.id === post.authorId);
  return {
    id: post.id,
    authorId: post.authorId,
    author: author
      ? {
          id: author.id,
          name: author.name,
          handle: author.handle,
          avatar: author.avatar,
          verified: Boolean(author.verified),
          isPrivate: Boolean(author.isPrivate)
        }
      : null,
    category: post.category,
    image: post.image,
    caption: post.caption,
    hashtags: post.hashtags || [],
    likes: (post.likeUserIds || []).length,
    likedByMe: viewerId ? (post.likeUserIds || []).includes(viewerId) : false,
    bookmarkedByMe: viewerId ? (post.bookmarkUserIds || []).includes(viewerId) : false,
    comments: (post.comments || []).map(c => {
      const cu = store.users.find(u => u.id === c.userId);
      return {
        id: c.id,
        userId: c.userId,
        user: cu ? { id: cu.id, name: cu.name, handle: cu.handle, avatar: cu.avatar } : null,
        text: c.text,
        createdAt: c.createdAt
      };
    }),
    createdAt: post.createdAt,
    updatedAt: post.updatedAt || post.createdAt
  };
}

function sanitizeConversation(conv, viewerId) {
  const otherId = conv.participants.find(id => id !== viewerId);
  const other = store.users.find(u => u.id === otherId);
  const unread = conv.messages.filter(m => m.senderId !== viewerId && !(m.readBy || []).includes(viewerId)).length;
  const lastMsg = conv.messages[conv.messages.length - 1] || null;
  return {
    id: conv.id,
    status: conv.status,
    isRequest: conv.status === 'pending' && conv.initiatorId !== viewerId,
    initiatorId: conv.initiatorId,
    blocked: isBlockedBetween(viewerId, otherId),
    otherUser: other
      ? { id: other.id, name: other.name, handle: other.handle, avatar: other.avatar, verified: Boolean(other.verified) }
      : null,
    unread,
    lastMessage: lastMsg
      ? { id: lastMsg.id, senderId: lastMsg.senderId, text: lastMsg.text, image: lastMsg.image, createdAt: lastMsg.createdAt }
      : null,
    messages: conv.messages.map(m => ({
      id: m.id,
      senderId: m.senderId,
      fromMe: m.senderId === viewerId,
      text: m.text,
      image: m.image || null,
      createdAt: m.createdAt
    }))
  };
}

module.exports = {
  isBlockedBetween,
  isFollowing,
  getFollowStatus,
  canViewPrivateProfile,
  sanitizeUser,
  sanitizePost,
  sanitizeConversation
};
