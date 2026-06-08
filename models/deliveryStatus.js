import mongoose from "mongoose";

const deliveryStatusSchema = new mongoose.Schema(
  {
    notification_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true
    },
    user_id: {
      type: String,
      required: true,
      index: true
    },
    channel: {
      type: String,
      required: true,
      enum: ["email", "in-app", "sms"]
    },
    status: {
      type: String,
      required: true,
      enum: ["pending", "sent", "failed"],
      default: "pending"
    },
    error_message: {
      type: String,
      default: null
    },
    attempts: {
      type: Number,
      default: 0
    },
    sent_at: {
      type: Date,
      default: null
    }
  },
  {
    collection: "delivery_status",
    timestamps: { createdAt: "created_at", updatedAt: "updated_at" }
  }
);

deliveryStatusSchema.index({ notification_id: 1, channel: 1 }, { unique: true });

export default mongoose.model("DeliveryStatus", deliveryStatusSchema);
