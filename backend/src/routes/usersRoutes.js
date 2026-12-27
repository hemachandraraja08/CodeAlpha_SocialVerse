'use strict';

const express = require('express');
const ctrl = require('../controllers/usersController');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { updateProfileSchema, reportSchema } = require('../utils/schemas');

const router = express.Router();

router.get('/', optionalAuth, ctrl.listUsers);
router.patch('/me', requireAuth, validate(updateProfileSchema), ctrl.updateMyProfile);
router.get('/me/follow-requests', requireAuth, ctrl.listFollowRequests);
router.post('/me/follow-requests/:followerId/accept', requireAuth, ctrl.acceptFollowRequest);
router.post('/me/follow-requests/:followerId/decline', requireAuth, ctrl.declineFollowRequest);
router.get('/:idOrHandle', optionalAuth, ctrl.getProfile);
router.post('/:id/follow', requireAuth, ctrl.toggleFollow);
router.post('/:id/block', requireAuth, ctrl.toggleBlock);
router.post('/:id/report', requireAuth, validate(reportSchema), ctrl.reportUser);

module.exports = router;
