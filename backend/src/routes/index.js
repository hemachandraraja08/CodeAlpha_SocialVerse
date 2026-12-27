'use strict';

const express = require('express');
const config = require('../config/env');
const { checkSupabaseHealth } = require('../config/supabase');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { uploadImage } = require('../middleware/upload');
const { createStorySchema } = require('../utils/schemas');

const authRoutes = require('./authRoutes');
const usersRoutes = require('./usersRoutes');
const postsRoutes = require('./postsRoutes');
const messagesRoutes = require('./messagesRoutes');
const storiesCtrl = require('../controllers/storiesController');
const notificationsCtrl = require('../controllers/notificationsController');
const { listSavedPosts } = require('../controllers/postsController');
const { search } = require('../controllers/searchController');
const { uploadSingleImage } = require('../controllers/uploadsController');

const router = express.Router();

// Health check (includes live Supabase connectivity status)
router.get('/health', async (_req, res) => {
  const database = await checkSupabaseHealth();
  res.json({
    status: 'ok',
    service: 'socialverse-backend',
    environment: config.nodeEnv,
    port: config.port,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database
  });
});

// Core feature routes
router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/posts', postsRoutes);
router.use('/messages', messagesRoutes);

// Search
router.get('/search', optionalAuth, search);

// Saved posts
router.get('/saved', requireAuth, listSavedPosts);

// Stories
router.get('/stories', optionalAuth, storiesCtrl.listStories);
router.post('/stories', requireAuth, validate(createStorySchema), storiesCtrl.createStory);
router.post('/stories/:id/seen', requireAuth, storiesCtrl.markStorySeen);

// Notifications
router.get('/notifications', requireAuth, notificationsCtrl.listNotifications);
router.patch('/notifications/read-all', requireAuth, notificationsCtrl.markAllRead);
router.patch('/notifications/:id/read', requireAuth, notificationsCtrl.markRead);

// Photo uploads (local dev storage until Supabase Storage is connected)
router.post('/uploads/image', requireAuth, uploadImage.single('image'), uploadSingleImage);

module.exports = router;
