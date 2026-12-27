'use strict';

const express = require('express');
const ctrl = require('../controllers/postsController');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createPostSchema, updatePostSchema, commentSchema } = require('../utils/schemas');

const router = express.Router();

router.get('/', optionalAuth, ctrl.listPosts);
router.get('/:id', optionalAuth, ctrl.getPost);
router.post('/', requireAuth, validate(createPostSchema), ctrl.createPost);
router.patch('/:id', requireAuth, validate(updatePostSchema), ctrl.updatePost);
router.delete('/:id', requireAuth, ctrl.deletePost);
router.post('/:id/like', requireAuth, ctrl.toggleLike);
router.post('/:id/bookmark', requireAuth, ctrl.toggleBookmark);
router.post('/:id/comments', requireAuth, validate(commentSchema), ctrl.addComment);
router.delete('/:id/comments/:commentId', requireAuth, ctrl.deleteComment);

module.exports = router;
