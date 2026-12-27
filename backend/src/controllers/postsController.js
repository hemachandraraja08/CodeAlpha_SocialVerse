'use strict';

const crypto = require('crypto');
const { store } = require('../data/mockStore');
const { isSupabaseMode } = require('../middleware/auth');
const { isBlockedBetween, canViewPrivateProfile, sanitizePost } = require('../services/serializers');
const { mapSupabaseError, hydratePosts } = require('../services/supabaseService');
const AppError = require('../utils/AppError');

async function listPosts(req, res, next) {
  try {
    const viewerId = req.user ? req.user.id : null;
    const { category, tab } = req.query;

    if (isSupabaseMode()) {
      let query = req.supabase.from('posts').select('*').order('created_at', { ascending: false }).limit(50);
      if (category && category !== 'All') {
        query = query.eq('category', String(category));
      }
      if (tab === 'following' && viewerId) {
        const { data: fol } = await req.supabase
          .from('followers')
          .select('following_id')
          .eq('follower_id', viewerId)
          .eq('status', 'accepted');
        const ids = [viewerId, ...(fol || []).map(f => f.following_id)];
        query = query.in('author_id', ids);
      }
      if (tab === 'interests' && viewerId) {
        const { data: me } = await req.supabase.from('profiles').select('interests').eq('id', viewerId).maybeSingle();
        if (me?.interests?.length) query = query.in('category', me.interests);
      }

      const { data: rows, error } = await query;
      if (error) return next(mapSupabaseError(error));
      const posts = await hydratePosts(req.supabase, rows || [], viewerId);
      return res.json({ posts });
    }

    const followingIds = viewerId
      ? store.follows.filter(f => f.followerId === viewerId && f.status === 'accepted').map(f => f.followingId)
      : [];

    let items = store.posts.filter(p => {
      const author = store.users.find(u => u.id === p.authorId);
      if (!author || isBlockedBetween(viewerId, author.id)) return false;
      return canViewPrivateProfile(viewerId, author);
    });

    if (category && category !== 'All') {
      items = items.filter(p => p.category.toLowerCase() === String(category).toLowerCase());
    }
    if (tab === 'following' && viewerId) {
      items = items.filter(p => followingIds.includes(p.authorId) || p.authorId === viewerId);
    }
    if (tab === 'interests' && viewerId) {
      const interests = req.user.interests || [];
      if (interests.length) items = items.filter(p => interests.includes(p.category));
    }

    items.sort((a, b) => b.createdAt - a.createdAt);
    return res.json({ posts: items.map(p => sanitizePost(p, viewerId)) });
  } catch (err) {
    return next(err);
  }
}

async function getPost(req, res, next) {
  try {
    const viewerId = req.user ? req.user.id : null;

    if (isSupabaseMode()) {
      const { data: row, error } = await req.supabase.from('posts').select('*').eq('id', req.params.id).maybeSingle();
      if (error) return next(mapSupabaseError(error));
      if (!row) return next(new AppError(404, 'Post not found or private.', 'POST_NOT_FOUND'));
      const [post] = await hydratePosts(req.supabase, [row], viewerId);
      return res.json({ post });
    }

    const post = store.posts.find(p => p.id === req.params.id);
    if (!post) return next(new AppError(404, 'Post not found.', 'POST_NOT_FOUND'));

    const author = store.users.find(u => u.id === post.authorId);
    if (isBlockedBetween(viewerId, post.authorId) || !canViewPrivateProfile(viewerId, author)) {
      return next(new AppError(403, 'You do not have permission to view this post.', 'FORBIDDEN'));
    }
    return res.json({ post: sanitizePost(post, viewerId) });
  } catch (err) {
    return next(err);
  }
}

async function createPost(req, res, next) {
  try {
    const { image, caption, hashtags, category } = req.body;
    const cleanTags = (hashtags || []).map(h => h.replace(/^#/, '').toLowerCase()).filter(Boolean);

    if (isSupabaseMode()) {
      const { data: row, error } = await req.supabase
        .from('posts')
        .insert({
          author_id: req.user.id,
          category,
          image_url: image,
          caption,
          hashtags: cleanTags
        })
        .select('*')
        .single();
      if (error) return next(mapSupabaseError(error));
      const [post] = await hydratePosts(req.supabase, [row], req.user.id);
      return res.status(201).json({ post });
    }

    const post = {
      id: `p_${crypto.randomBytes(6).toString('hex')}`,
      authorId: req.user.id,
      category,
      image,
      caption,
      hashtags: cleanTags,
      likeUserIds: [],
      bookmarkUserIds: [],
      comments: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    store.posts.unshift(post);
    return res.status(201).json({ post: sanitizePost(post, req.user.id) });
  } catch (err) {
    return next(err);
  }
}

async function updatePost(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const patch = {};
      if (req.body.caption !== undefined) patch.caption = req.body.caption;
      if (req.body.category !== undefined) patch.category = req.body.category;
      if (req.body.image !== undefined) patch.image_url = req.body.image;
      if (req.body.hashtags !== undefined) {
        patch.hashtags = req.body.hashtags.map(h => h.replace(/^#/, '').toLowerCase()).filter(Boolean);
      }

      const { data: existing, error: fetchErr } = await req.supabase
        .from('posts')
        .select('id, author_id')
        .eq('id', req.params.id)
        .maybeSingle();
      if (fetchErr) return next(mapSupabaseError(fetchErr));
      if (!existing) return next(new AppError(404, 'Post not found.', 'POST_NOT_FOUND'));
      if (existing.author_id !== req.user.id) {
        return next(new AppError(403, 'You can only edit your own posts.', 'FORBIDDEN'));
      }

      const { data: row, error } = await req.supabase
        .from('posts')
        .update(patch)
        .eq('id', req.params.id)
        .select('*')
        .single();
      if (error) return next(mapSupabaseError(error));
      const [post] = await hydratePosts(req.supabase, [row], req.user.id);
      return res.json({ post });
    }

    const post = store.posts.find(p => p.id === req.params.id);
    if (!post) return next(new AppError(404, 'Post not found.', 'POST_NOT_FOUND'));
    if (post.authorId !== req.user.id) {
      return next(new AppError(403, 'You can only edit your own posts.', 'FORBIDDEN'));
    }
    if (req.body.caption !== undefined) post.caption = req.body.caption;
    if (req.body.category !== undefined) post.category = req.body.category;
    if (req.body.image !== undefined) post.image = req.body.image;
    if (req.body.hashtags !== undefined) {
      post.hashtags = req.body.hashtags.map(h => h.replace(/^#/, '').toLowerCase()).filter(Boolean);
    }
    post.updatedAt = Date.now();
    return res.json({ post: sanitizePost(post, req.user.id) });
  } catch (err) {
    return next(err);
  }
}

async function deletePost(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { data: existing, error: fetchErr } = await req.supabase
        .from('posts')
        .select('id, author_id')
        .eq('id', req.params.id)
        .maybeSingle();
      if (fetchErr) return next(mapSupabaseError(fetchErr));
      if (!existing) return next(new AppError(404, 'Post not found.', 'POST_NOT_FOUND'));
      if (existing.author_id !== req.user.id) {
        return next(new AppError(403, 'You can only delete your own posts.', 'FORBIDDEN'));
      }
      const { error } = await req.supabase.from('posts').delete().eq('id', req.params.id);
      if (error) return next(mapSupabaseError(error));
      return res.json({ message: 'Post deleted.' });
    }

    const idx = store.posts.findIndex(p => p.id === req.params.id);
    if (idx === -1) return next(new AppError(404, 'Post not found.', 'POST_NOT_FOUND'));
    if (store.posts[idx].authorId !== req.user.id) {
      return next(new AppError(403, 'You can only delete your own posts.', 'FORBIDDEN'));
    }
    store.posts.splice(idx, 1);
    return res.json({ message: 'Post deleted.' });
  } catch (err) {
    return next(err);
  }
}

async function toggleLike(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { data: postRow, error: pErr } = await req.supabase.from('posts').select('*').eq('id', req.params.id).maybeSingle();
      if (pErr) return next(mapSupabaseError(pErr));
      if (!postRow) return next(new AppError(404, 'Post not found or private.', 'POST_NOT_FOUND'));

      const { data: existing } = await req.supabase
        .from('likes')
        .select('post_id')
        .eq('post_id', req.params.id)
        .eq('user_id', req.user.id)
        .maybeSingle();

      if (existing) {
        const { error } = await req.supabase.from('likes').delete().eq('post_id', req.params.id).eq('user_id', req.user.id);
        if (error) return next(mapSupabaseError(error));
      } else {
        const { error } = await req.supabase.from('likes').insert({ post_id: req.params.id, user_id: req.user.id });
        if (error) return next(mapSupabaseError(error));
        if (postRow.author_id !== req.user.id) {
          await req.supabase.from('notifications').insert({
            recipient_id: postRow.author_id,
            actor_id: req.user.id,
            type: 'like',
            post_id: postRow.id,
            text: 'liked your post'
          });
        }
      }

      const [post] = await hydratePosts(req.supabase, [postRow], req.user.id);
      return res.json({ post });
    }

    const post = store.posts.find(p => p.id === req.params.id);
    if (!post) return next(new AppError(404, 'Post not found.', 'POST_NOT_FOUND'));
    const author = store.users.find(u => u.id === post.authorId);
    if (!canViewPrivateProfile(req.user.id, author)) {
      return next(new AppError(403, 'You cannot interact with this private post.', 'FORBIDDEN'));
    }

    const idx = post.likeUserIds.indexOf(req.user.id);
    if (idx === -1) {
      post.likeUserIds.push(req.user.id);
      if (post.authorId !== req.user.id) {
        store.notifications.unshift({
          id: `n_${crypto.randomBytes(5).toString('hex')}`,
          recipientId: post.authorId,
          actorId: req.user.id,
          type: 'like',
          postId: post.id,
          text: 'liked your post',
          read: false,
          createdAt: Date.now()
        });
      }
    } else {
      post.likeUserIds.splice(idx, 1);
    }
    return res.json({ post: sanitizePost(post, req.user.id) });
  } catch (err) {
    return next(err);
  }
}

async function toggleBookmark(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { data: postRow, error: pErr } = await req.supabase.from('posts').select('*').eq('id', req.params.id).maybeSingle();
      if (pErr) return next(mapSupabaseError(pErr));
      if (!postRow) return next(new AppError(404, 'Post not found or private.', 'POST_NOT_FOUND'));

      const { data: existing } = await req.supabase
        .from('saved_posts')
        .select('post_id')
        .eq('post_id', req.params.id)
        .eq('user_id', req.user.id)
        .maybeSingle();

      if (existing) {
        await req.supabase.from('saved_posts').delete().eq('post_id', req.params.id).eq('user_id', req.user.id);
      } else {
        const { error } = await req.supabase.from('saved_posts').insert({ post_id: req.params.id, user_id: req.user.id });
        if (error) return next(mapSupabaseError(error));
      }

      const [post] = await hydratePosts(req.supabase, [postRow], req.user.id);
      return res.json({ bookmarked: !existing, post });
    }

    const post = store.posts.find(p => p.id === req.params.id);
    if (!post) return next(new AppError(404, 'Post not found.', 'POST_NOT_FOUND'));
    const idx = post.bookmarkUserIds.indexOf(req.user.id);
    if (idx === -1) post.bookmarkUserIds.push(req.user.id);
    else post.bookmarkUserIds.splice(idx, 1);
    return res.json({ bookmarked: idx === -1, post: sanitizePost(post, req.user.id) });
  } catch (err) {
    return next(err);
  }
}

async function addComment(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { data: postRow, error: pErr } = await req.supabase.from('posts').select('*').eq('id', req.params.id).maybeSingle();
      if (pErr) return next(mapSupabaseError(pErr));
      if (!postRow) return next(new AppError(404, 'Post not found or private.', 'POST_NOT_FOUND'));

      const { data: comment, error } = await req.supabase
        .from('comments')
        .insert({ post_id: postRow.id, user_id: req.user.id, text: req.body.text })
        .select('*')
        .single();
      if (error) return next(mapSupabaseError(error));

      if (postRow.author_id !== req.user.id) {
        await req.supabase.from('notifications').insert({
          recipient_id: postRow.author_id,
          actor_id: req.user.id,
          type: 'comment',
          post_id: postRow.id,
          text: `commented: "${req.body.text.slice(0, 60)}"`
        });
      }

      const [post] = await hydratePosts(req.supabase, [postRow], req.user.id);
      return res.status(201).json({ comment, post });
    }

    const post = store.posts.find(p => p.id === req.params.id);
    if (!post) return next(new AppError(404, 'Post not found.', 'POST_NOT_FOUND'));
    const author = store.users.find(u => u.id === post.authorId);
    if (!canViewPrivateProfile(req.user.id, author)) {
      return next(new AppError(403, 'You cannot comment on this private post.', 'FORBIDDEN'));
    }

    const comment = {
      id: `c_${crypto.randomBytes(5).toString('hex')}`,
      userId: req.user.id,
      text: req.body.text,
      createdAt: Date.now()
    };
    post.comments.push(comment);
    if (post.authorId !== req.user.id) {
      store.notifications.unshift({
        id: `n_${crypto.randomBytes(5).toString('hex')}`,
        recipientId: post.authorId,
        actorId: req.user.id,
        type: 'comment',
        postId: post.id,
        text: `commented: "${comment.text.slice(0, 60)}"`,
        read: false,
        createdAt: Date.now()
      });
    }
    return res.status(201).json({ comment, post: sanitizePost(post, req.user.id) });
  } catch (err) {
    return next(err);
  }
}

async function deleteComment(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { error } = await req.supabase
        .from('comments')
        .delete()
        .eq('id', req.params.commentId)
        .eq('post_id', req.params.id);
      if (error) return next(mapSupabaseError(error));
      return res.json({ message: 'Comment deleted.' });
    }

    const post = store.posts.find(p => p.id === req.params.id);
    if (!post) return next(new AppError(404, 'Post not found.', 'POST_NOT_FOUND'));
    const idx = post.comments.findIndex(c => c.id === req.params.commentId);
    if (idx === -1) return next(new AppError(404, 'Comment not found.', 'COMMENT_NOT_FOUND'));
    const comment = post.comments[idx];
    if (comment.userId !== req.user.id && post.authorId !== req.user.id) {
      return next(new AppError(403, 'You can only delete your own comments.', 'FORBIDDEN'));
    }
    post.comments.splice(idx, 1);
    return res.json({ message: 'Comment deleted.' });
  } catch (err) {
    return next(err);
  }
}

async function listSavedPosts(req, res, next) {
  try {
    if (isSupabaseMode()) {
      const { data: savedRows, error } = await req.supabase
        .from('saved_posts')
        .select('post_id')
        .eq('user_id', req.user.id)
        .order('created_at', { ascending: false });
      if (error) return next(mapSupabaseError(error));
      const ids = (savedRows || []).map(s => s.post_id);
      if (!ids.length) return res.json({ posts: [] });
      const { data: postRows, error: pErr } = await req.supabase.from('posts').select('*').in('id', ids);
      if (pErr) return next(mapSupabaseError(pErr));
      const posts = await hydratePosts(req.supabase, postRows || [], req.user.id);
      return res.json({ posts });
    }

    const saved = store.posts
      .filter(p => (p.bookmarkUserIds || []).includes(req.user.id))
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(p => sanitizePost(p, req.user.id));
    return res.json({ posts: saved });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listPosts,
  getPost,
  createPost,
  updatePost,
  deletePost,
  toggleLike,
  toggleBookmark,
  addComment,
  deleteComment,
  listSavedPosts
};
