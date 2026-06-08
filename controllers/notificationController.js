import Notification from "../models/notification.js";
import {
  toNotificationId,
  listNotifications as listNotificationsService,
  getUnreadCount,
  createNotifications,
  notifyAllStudents,
  getPriorityTop,
  getPlacementStudentsLast7Days,
  getPreferences as getPreferencesService,
  updatePreferences as updatePreferencesService,
  invalidateCacheForUser
} from "../services/notificationService.js";
import { sendSseEvent, addSseClient } from "../utils/sseClients.js";
import { getQueueStats, getDeadLetterQueue } from "../services/queueService.js";

export const listNotifications = async (req, res) => {
  const result = await listNotificationsService(req.user.id, req.query);
  res.status(200).json(result);
};

export const getNotification = async (req, res) => {
  const notification = await Notification.findOne({
    _id: toNotificationId(req.params.id),
    user_id: String(req.user.id)
  });

  if (!notification) {
    return res.status(404).json({
      error: { code: "not_found", message: "Notification not found", details: {} }
    });
  }

  res.status(200).json(notification);
};

export const createNotification = async (req, res) => {
  if (!req.body.title || !req.body.body || !req.body.user_id) {
    return res.status(400).json({
      error: {
        code: "invalid_request",
        message: "user_id, title, and body are required",
        details: {}
      }
    });
  }

  const created = await createNotifications(req.body);
  res.status(201).json(created.length === 1 ? created[0] : created);
};

export const notifyAll = async (req, res) => {
  const { student_ids, message, type, delivery_channels } = req.body;

  if (!Array.isArray(student_ids) || student_ids.length === 0 || !message) {
    return res.status(400).json({
      error: {
        code: "invalid_request",
        message: "student_ids (array) and message are required",
        details: {}
      }
    });
  }

  const result = await notifyAllStudents({ student_ids, message, type, delivery_channels });
  res.status(202).json({
    message: "Batch notification accepted for async processing",
    ...result
  });
};

export const updateNotification = async (req, res) => {
  const updates = {};

  if (req.body.is_read !== undefined) {
    updates.is_read = Boolean(req.body.is_read);
    updates.read_at = updates.is_read ? new Date() : null;
  }

  if (req.body.is_archived !== undefined) {
    updates.is_archived = Boolean(req.body.is_archived);
  }

  const notification = await Notification.findOneAndUpdate(
    { _id: toNotificationId(req.params.id), user_id: String(req.user.id) },
    { $set: updates },
    { new: true }
  );

  if (!notification) {
    return res.status(404).json({
      error: { code: "not_found", message: "Notification not found", details: {} }
    });
  }

  await invalidateCacheForUser(req.user.id);
  sendSseEvent(req.user.id, "notification.updated", {
    event: "notification.updated",
    id: String(notification._id),
    ts: new Date().toISOString(),
    data: notification
  });

  res.status(200).json(notification);
};

export const batchMarkRead = async (req, res) => {
  if (!Array.isArray(req.body.ids) || req.body.ids.length === 0) {
    return res.status(400).json({
      error: {
        code: "invalid_request",
        message: "Request must include an array of notification IDs",
        details: {}
      }
    });
  }

  const ids = req.body.ids.map(toNotificationId).filter(Boolean);
  const readAt = req.body.read_at ? new Date(req.body.read_at) : new Date();

  const result = await Notification.updateMany(
    { _id: { $in: ids }, user_id: String(req.user.id) },
    { $set: { is_read: true, read_at: readAt } }
  );

  await invalidateCacheForUser(req.user.id);
  res.status(200).json({ updated: result.modifiedCount });
};

export const markAllRead = async (req, res) => {
  const filter = {
    user_id: String(req.user.id),
    is_read: false
  };

  if (req.body.older_than) {
    const olderThan = new Date(req.body.older_than);
    if (!Number.isNaN(olderThan.valueOf())) {
      filter.created_at = { $lte: olderThan };
    }
  }

  const result = await Notification.updateMany(filter, {
    $set: { is_read: true, read_at: new Date() }
  });

  await invalidateCacheForUser(req.user.id);
  res.status(200).json({ updated: result.modifiedCount });
};

export const deleteNotification = async (req, res) => {
  const notification = await Notification.findOneAndDelete({
    _id: toNotificationId(req.params.id),
    user_id: String(req.user.id)
  });

  if (!notification) {
    return res.status(404).json({
      error: { code: "not_found", message: "Notification not found", details: {} }
    });
  }

  await invalidateCacheForUser(req.user.id);
  sendSseEvent(req.user.id, "notification.deleted", {
    event: "notification.deleted",
    id: String(notification._id),
    ts: new Date().toISOString(),
    data: { id: notification._id }
  });

  res.status(204).end();
};

export const unreadCount = async (req, res) => {
  const count = await getUnreadCount(req.user.id);
  res.status(200).json({ unread_count: count });
};

export const getTopPriorityNotifications = async (req, res) => {
  const result = await getPriorityTop(req.user.id, req.query.n);
  res.status(200).json(result);
};

export const getPreferences = async (req, res) => {
  const preferences = await getPreferencesService(req.user.id);
  res.status(200).json(preferences);
};

export const updatePreferences = async (req, res) => {
  const preference = await updatePreferencesService(req.user.id, req.body);
  res.status(200).json(preference);
};

export const getPlacementRecipients = async (req, res) => {
  const studentIds = await getPlacementStudentsLast7Days();
  res.status(200).json({ student_ids: studentIds, count: studentIds.length });
};

export const getQueueHealth = async (req, res) => {
  res.status(200).json({
    queue: getQueueStats(),
    dead_letter_count: getDeadLetterQueue().length
  });
};

export const openSseStream = async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  res.write(
    `event: connected\ndata: ${JSON.stringify({ message: "connected", user_id: req.user.id })}\n\n`
  );

  const interval = setInterval(() => {
    res.write(": keep-alive\n\n");
  }, 25000);

  addSseClient(req.user.id, res);

  res.on("close", () => {
    clearInterval(interval);
  });
};
