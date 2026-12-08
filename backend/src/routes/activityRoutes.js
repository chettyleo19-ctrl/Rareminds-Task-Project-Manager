const express = require('express');
const activityController = require('../controllers/activityController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/', activityController.listActivities);
router.get('/notifications', activityController.listNotifications);
router.patch('/notifications/read-all', activityController.markAllNotificationsRead);
router.patch('/notifications/:id/read', activityController.markNotificationRead);

module.exports = router;
