const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const { ROLES } = require('../config/constants');
const Task = require('../models/Task');
const { asyncHandler } = require('../middleware/errorHandler');

const listActivities = asyncHandler(async (req, res) => {
  const { task, entityType, entityId, page = 1, limit = 30 } = req.query;
  const filter = {};

  if (task) filter.task = task;
  if (entityType) filter.entityType = entityType;
  if (entityId) filter.entityId = entityId;

  // Standard User only sees activity logs for tasks assigned to them
  if (req.user.role === ROLES.USER) {
    const myTasks = await Task.find({ assignee: req.user._id }).select('_id');
    filter.task = { $in: myTasks.map((t) => t._id) };
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 30));

  const [logs, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    ActivityLog.countDocuments(filter),
  ]);

  res.json({
    logs,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

const listNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ recipient: req.user._id })
    .sort({ createdAt: -1 })
    .limit(30);
  const unreadCount = await Notification.countDocuments({
    recipient: req.user._id,
    isRead: false,
  });
  res.json({ notifications, unreadCount });
});

const markNotificationRead = asyncHandler(async (req, res) => {
  await Notification.updateOne(
    { _id: req.params.id, recipient: req.user._id },
    { $set: { isRead: true } }
  );
  res.json({ message: 'Notification marked as read' });
});

const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, isRead: false },
    { $set: { isRead: true } }
  );
  res.json({ message: 'All notifications marked as read' });
});

module.exports = {
  listActivities,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
