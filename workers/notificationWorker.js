import DeliveryStatus from "../models/deliveryStatus.js";
import { sendEmail } from "../services/emailService.js";
import { registerHandler } from "../services/queueService.js";
import { pushToUser } from "../utils/wsGateway.js";
import { sendSseEvent } from "../utils/sseClients.js";
import { invalidateUserCache } from "../services/cacheService.js";

const markDelivery = async (notificationId, userId, channel, status, errorMessage = null) => {
  await DeliveryStatus.findOneAndUpdate(
    { notification_id: notificationId, channel },
    {
      $set: {
        status,
        error_message: errorMessage,
        sent_at: status === "sent" ? new Date() : null
      },
      $inc: { attempts: 1 }
    },
    { upsert: true }
  );
};

const handleInAppDelivery = async (event) => {
  const { notification } = event;
  const userId = String(notification.user_id);

  pushToUser(userId, "notification.created", notification);
  sendSseEvent(userId, "notification.created", notification);
  await markDelivery(notification._id, notification.user_id, "in-app", "sent");
  await invalidateUserCache(userId);
};

const handleEmailDelivery = async (event) => {
  const { notification, recipientEmail } = event;

  if (!recipientEmail) {
    await markDelivery(notification._id, notification.user_id, "email", "failed", "No email address");
    return;
  }

  try {
    await sendEmail({
      to: recipientEmail,
      subject: notification.title,
      body: notification.body,
      notificationId: String(notification._id)
    });
    await markDelivery(notification._id, notification.user_id, "email", "sent");
  } catch (error) {
    await markDelivery(
      notification._id,
      notification.user_id,
      "email",
      error.name === "TransientError" ? "pending" : "failed",
      error.message
    );
    throw error;
  }
};

export const startNotificationWorker = () => {
  registerHandler("notification.deliver", async (event) => {
    const channels = event.delivery_channels || ["in-app"];

    if (channels.includes("in-app")) {
      await handleInAppDelivery(event);
    }

    if (channels.includes("email")) {
      await handleEmailDelivery(event);
    }
  });

  console.log("Notification delivery worker started");
};
