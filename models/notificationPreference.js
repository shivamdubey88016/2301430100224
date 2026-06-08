import mongoose from "mongoose";

const NotificationPreferenceSchema = new mongoose.Schema(
  {
    user_id: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    channels: {
      type: {
        "in-app": { type: Boolean, default: true },
        email: { type: Boolean, default: false },
        sms: { type: Boolean, default: false }
      },
      default: {
        "in-app": true,
        email: false,
        sms: false
      }
    },
    muted_types: {
      type: [String],
      default: []
    },
    updated_at: {
      type: Date,
      default: () => new Date()
    }
  },
  {
    collection: "notification_preferences"
  }
);

export default mongoose.model("NotificationPreference", NotificationPreferenceSchema);
