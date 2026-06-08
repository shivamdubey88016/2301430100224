import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    user_id: {
      type: String,
      required: true,
      index: true
    },
    type: {
      type: String,
      required: true,
      default: "system"
    },
    title: {
      type: String,
      required: true
    },
    body: {
      type: String,
      required: true
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    url: {
      type: String,
      default: null
    },
    channel: {
      type: String,
      default: "in-app"
    },
    is_read: {
      type: Boolean,
      default: false,
      index: true
    },
    is_archived: {
      type: Boolean,
      default: false,
      index: true
    },
    priority: {
      type: String,
      default: "normal"
    },
    created_at: {
      type: Date,
      default: () => new Date(),
      index: true
    },
    read_at: {
      type: Date,
      default: null
    },
    expires_at: {
      type: Date,
      default: null
    }
  },
  {
    collection: "notifications"
  }
);

notificationSchema.index({ user_id: 1, created_at: -1 });
notificationSchema.index({ user_id: 1, is_read: 1, created_at: -1 });
notificationSchema.index({ user_id: 1, is_archived: 1 });
notificationSchema.index({ type: 1, created_at: -1 });
notificationSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("Notification", notificationSchema);
