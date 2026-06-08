import dotenv from "dotenv";
import mongoose from "mongoose";
import Notification from "../models/notification.js";
import NotificationPreference from "../models/notificationPreference.js";

dotenv.config();

const USER_ID = process.env.SEED_USER_ID || "3887c1a6-4fbe-4962-b2d8-21f5dca54c62";

const sampleNotifications = [
  {
    user_id: USER_ID,
    type: "placement",
    title: "TCS Placement Drive",
    body: "TCS is visiting campus on June 15. Register before the deadline.",
    url: "/placements/tcs",
    channel: "in-app",
    priority: "high",
    is_read: false,
    created_at: new Date(Date.now() - 1 * 60 * 60 * 1000)
  },
  {
    user_id: USER_ID,
    type: "placement",
    title: "Infosys Shortlist Announced",
    body: "You have been shortlisted for the Infosys technical round.",
    url: "/placements/infosys",
    channel: "in-app",
    priority: "high",
    is_read: false,
    created_at: new Date(Date.now() - 3 * 60 * 60 * 1000)
  },
  {
    user_id: USER_ID,
    type: "result",
    title: "Semester Results Published",
    body: "Your 6th semester results are now available on the portal.",
    url: "/results",
    channel: "in-app",
    priority: "normal",
    is_read: false,
    created_at: new Date(Date.now() - 5 * 60 * 60 * 1000)
  },
  {
    user_id: USER_ID,
    type: "event",
    title: "Tech Fest 2026",
    body: "Annual tech fest starts this Friday. Register your team now.",
    url: "/events/techfest",
    channel: "in-app",
    priority: "normal",
    is_read: true,
    read_at: new Date(Date.now() - 2 * 60 * 60 * 1000),
    created_at: new Date(Date.now() - 24 * 60 * 60 * 1000)
  },
  {
    user_id: USER_ID,
    type: "system",
    title: "Password Changed",
    body: "Your account password was changed successfully.",
    channel: "in-app",
    priority: "low",
    is_read: true,
    read_at: new Date(Date.now() - 48 * 60 * 60 * 1000),
    created_at: new Date(Date.now() - 48 * 60 * 60 * 1000)
  },
  {
    user_id: USER_ID,
    type: "message",
    title: "New message from Dr. Sharma",
    body: "You have a new secure message in your inbox.",
    data: { conversationId: "c-456" },
    url: "/inbox/456",
    channel: "in-app",
    priority: "normal",
    is_read: false,
    created_at: new Date(Date.now() - 30 * 60 * 1000)
  }
];

const seed = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("MONGO_URI is required");
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  await Notification.deleteMany({ user_id: USER_ID });
  await Notification.insertMany(sampleNotifications);

  await NotificationPreference.findOneAndUpdate(
    { user_id: USER_ID },
    {
      $set: {
        channels: { "in-app": true, email: true, sms: false },
        muted_types: [],
        updated_at: new Date()
      }
    },
    { upsert: true }
  );

  const unread = sampleNotifications.filter((n) => !n.is_read).length;
  console.log(`Seeded ${sampleNotifications.length} notifications for user ${USER_ID}`);
  console.log(`Unread: ${unread}`);
  console.log("\nLogin with: POST /api/v1/auth/login");
  console.log(`Body: { "user_id": "${USER_ID}" }`);

  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
