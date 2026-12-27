'use strict';

const { z } = require('zod');
const { CATEGORIES } = require('../data/mockStore');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  handle: z.string().trim().min(3, 'Username must be at least 3 characters').max(32).regex(/^[a-zA-Z0-9._]+$/, 'Username may only contain letters, numbers, dots, and underscores'),
  email: z.string().trim().email('Please provide a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128)
});

const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required').max(128)
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  handle: z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9._]+$/).optional(),
  bio: z.string().trim().max(240).optional(),
  location: z.string().trim().max(60).optional(),
  website: z.string().trim().max(100).optional(),
  avatar: z.string().trim().max(500000).optional(),
  isPrivate: z.boolean().optional(),
  interests: z.array(z.enum(CATEGORIES)).max(6).optional()
});

const createPostSchema = z.object({
  image: z.string().trim().min(1, 'Post image URL or path is required').max(500000),
  caption: z.string().trim().min(1, 'Caption is required').max(600),
  hashtags: z.array(z.string().trim().max(40)).max(12).optional().default([]),
  category: z.enum(CATEGORIES).default('Lifestyle')
});

const updatePostSchema = z.object({
  image: z.string().trim().min(1).max(500000).optional(),
  caption: z.string().trim().min(1).max(600).optional(),
  hashtags: z.array(z.string().trim().max(40)).max(12).optional(),
  category: z.enum(CATEGORIES).optional()
});

const commentSchema = z.object({
  text: z.string().trim().min(1, 'Comment cannot be empty').max(300)
});

const sendMessageSchema = z.object({
  recipientId: z.string().trim().min(1).optional(),
  text: z.string().trim().max(1000).optional().default(''),
  image: z.string().trim().max(500000).nullable().optional()
}).refine(d => Boolean(d.text || d.image), {
  message: 'Message text or image is required'
});

const createStorySchema = z.object({
  image: z.string().trim().min(1, 'Story image is required').max(500000),
  caption: z.string().trim().max(200).optional().default('')
});

const reportSchema = z.object({
  reason: z.enum(['spam', 'harassment', 'impersonation', 'inappropriate', 'other']),
  details: z.string().trim().max(500).optional().default('')
});

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  createPostSchema,
  updatePostSchema,
  commentSchema,
  sendMessageSchema,
  createStorySchema,
  reportSchema
};
