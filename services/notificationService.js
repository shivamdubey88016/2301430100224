import mongoose from "mongoose";
import Notification from "../models/notification.js";
import NotificationPreference from "../models/notificationPreference.js";
import DeliveryStatus from "../models/deliveryStatus.js";
import { publishEvents } from "./queueService.js";
import {
  getCachedUnreadCount,
  setCachedUnreadCount,
  getCachedList,
  setCachedList,
  invalidateUserCache
} from "./cacheService.js";
import { getTopPriorityNotifications } from "./priorityInbox.js";

export const toNotificationId = (id) => {
  try {
    return new mongoose.Types.ObjectId(id);
  } catch {
    return null;
  }
};

const buildListFilter = (userId, query) => {
  const filter = {
    user_id: String(userId),
    is_archived: false
  };

  const status = query.status || "all";
  if (status === "unread") filter.is_read = false;
  else if (status === "read") filter.is_read = true;

  if (query.type) filter.type = query.type;
  if (query.channel) filter.channel = query.channel;

  if (query.since) {
    const sinceDate = new Date(query.since);
    if (!Number.isNaN(sinceDate.valueOf())) {
      filter.created_at = { ...(filter.created_at || {}), $gte: sinceDate };
    }
  }

  if (query.before) {
    const beforeDate = new Date(query.before);
    if (!Number.isNaN(beforeDate.valueOf())) {
      filter.created_at = { ...(filter.created_at || {}), $lte: beforeDate };
    }
  }

  return filter;
};

export const listNotifications = async (userId, query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const perPage = Math.min(100, Math.max(1, parseInt(query.per_page, 10) || 20));
  const cacheQuery = { ...query, page, per_page: perPage };

  const cached = await getCachedList(userId, cacheQuery);
  if (cached) return cached;

  const filter = buildListFilter(userId, query);

  const [total, unreadCount, notifications] = await Promise.all([
    Notification.countDocuments(filter),
    getUnreadCount(userId),
    Notification.find(filter)
      .sort({ created_at: -1 })
      .skip((page - 1) * perPage)
      .limit(perPage)
      .lean()
  ]);

  const result = {
    data: notifications,
    meta: { page, per_page: perPage, total, unread_count: unreadCount }
  };

  await setCachedList(userId, cacheQuery, result);
  return result;
};

export const getUnreadCount = async (userId) => {
  const cached = await getCachedUnreadCount(userId);
  if (cached !== null) return cached;

  const count = await Notification.countDocuments({
    user_id: String(userId),
    is_read: false,
    is_archived: false
  });

  await setCachedUnreadCount(userId, count);
  return count;
};

export const createNotifications = async (body) => {
  const recipients = Array.isArray(body.user_id) ? body.user_id : [body.user_id];
  const payload = {
    type: body.type || "system",
    title: body.title,
    body: body.body,
    data: body.data || {},
    url: body.url || null,
    channel: body.channel || "in-app",
    priority: body.priority || "normal",
    created_at: new Date(),
    expires_at: body.expires_at ? new Date(body.expires_at) : null
  };

  const documents = recipients
    .filter(Boolean)
    .map((userId) => ({ ...payload, user_id: String(userId) }));

  const created = await Notification.insertMany(documents);

  const events = created.map((notification) => ({
    type: "notification.deliver",
    notification,
    delivery_channels: body.delivery_channels || ["in-app"],
    recipientEmail: body.recipient_email || null
  }));

  publishEvents(events);

  for (const notification of created) {
    await invalidateUserCache(String(notification.user_id));
  }

  return created;
};

export const notifyAllStudents = async ({ student_ids, message, type = "placement", delivery_channels }) => {
  const BATCH_SIZE = 1000;
  const channels = delivery_channels || ["in-app", "email"];
  let totalCreated = 0;
  const allEvents = [];

  for (let i = 0; i < student_ids.length; i += BATCH_SIZE) {
    const batch = student_ids.slice(i, i + BATCH_SIZE);
    const notifications = batch.map((studentId) => ({
      user_id: String(studentId),
      type,
      title: "Placement Alert",
      body: message,
      channel: "in-app",
      is_read: false,
      priority: type === "placement" ? "high" : "normal",
      created_at: new Date()
    }));

    const created = await Notification.insertMany(notifications);
    totalCreated += created.length;

    created.forEach((notification) => {
      allEvents.push({
        type: "notification.deliver",
        notification,
        delivery_channels: channels,
        recipientEmail: null
      });
    });
  }

  publishEvents(allEvents);
  return { created: totalCreated, queued: allEvents.length };
};

export const getPriorityTop = async (userId, n = 10) => {
  const limit = Math.min(20, Math.max(1, parseInt(n, 10) || 10));

  const notifications = await Notification.find({
    user_id: String(userId),
    is_read: false,
    is_archived: false
  }).lean();

  const top = getTopPriorityNotifications(notifications, limit);
  return {
    data: top,
    meta: { requested: limit, returned: top.length }
  };
};

export const getPlacementStudentsLast7Days = async () => {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  return Notification.distinct("user_id", {
    type: "placement",
    created_at: { $gte: since }
  });
};

export const getPreferences = async (userId) => {
  const preferences = await NotificationPreference.findOne({ user_id: String(userId) });
  return (
    preferences || {
      user_id: userId,
      channels: { "in-app": true, email: false, sms: false },
      muted_types: []
    }
  );
};

export const updatePreferences = async (userId, body) => {
  return NotificationPreference.findOneAndUpdate(
    { user_id: String(userId) },
    {
      $set: {
        channels: body.channels || {},
        muted_types: Array.isArray(body.muted_types) ? body.muted_types : [],
        updated_at: new Date()
      }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
};

export const invalidateCacheForUser = invalidateUserCache;

export { DeliveryStatus };
