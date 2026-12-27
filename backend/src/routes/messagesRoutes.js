'use strict';

const express = require('express');
const ctrl = require('../controllers/messagesController');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { sendMessageSchema } = require('../utils/schemas');

const router = express.Router();

router.use(requireAuth);
router.get('/conversations', ctrl.listConversations);
router.get('/conversations/:id', ctrl.getConversation);
router.post('/conversations', validate(sendMessageSchema), ctrl.sendMessage);
router.post('/conversations/:id/messages', validate(sendMessageSchema), ctrl.sendMessage);
router.post('/conversations/:id/accept', ctrl.acceptRequest);
router.post('/conversations/:id/decline', ctrl.declineRequest);

module.exports = router;
