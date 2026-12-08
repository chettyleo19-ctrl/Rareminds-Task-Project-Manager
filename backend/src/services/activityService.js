const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');

let ioInstance = null;

const setSocketIO = (io) => {
  ioInstance = io;
};

const emitRealtimeEvent = (event, payload, userIds = []) => {
  if (!ioInstance) return;
  if (userIds.length > 0) {
    userIds.forEach((uid) => {
      if (uid) ioInstance.to(`user:${uid.toString()}`).emit(event, payload);
    });
  } else {
    ioInstance.emit(event, payload);
  }
};

const logActivity = async ({
  actor,
  action,
  entityType = 'Task',
  entityId,
  entityCode = '',
  task = null,
  summary,
  changes = [],
  metadata = {},
}) => {
  if (!actor || !entityId) return null;
  const entry = await ActivityLog.create({
    actor: actor._id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    entityType,
    entityId,
    entityCode,
    task: task || (entityType === 'Task' ? entityId : undefined),
    summary,
    changes,
    metadata,
  });

  emitRealtimeEvent('activity:new', {
    _id: entry._id,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    entityCode: entry.entityCode,
    summary: entry.summary,
    createdAt: entry.createdAt,
  });

  return entry;
};

const notifyUser = async ({ recipientId, actorId, type = 'info', title, message, link = '/tasks' }) => {
  if (!recipientId) return null;
  const notif = await Notification.create({
    recipient: recipientId,
    actor: actorId,
    type,
    title,
    message,
    link,
  });
  emitRealtimeEvent('notification:new', notif, [recipientId]);
  return notif;
};

module.exports = {
  setSocketIO,
  emitRealtimeEvent,
  logActivity,
  notifyUser,
};
