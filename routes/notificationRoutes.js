import express from "express";
import {
  listNotifications,
  getNotification,
  createNotification,
  notifyAll,
  updateNotification,
  batchMarkRead,
  markAllRead,
  deleteNotification,
  unreadCount,
  getTopPriorityNotifications,
  getPreferences,
  updatePreferences,
  getPlacementRecipients,
  getQueueHealth
} from "../controllers/notificationController.js";
import { serviceAuthMiddleware } from "../middleware/serviceAuthMiddleware.js";
import { asyncHandler } from "../middleware/errorMiddleware.js";

const router = express.Router();

router.get("/", asyncHandler(listNotifications));
router.get("/unread_count", asyncHandler(unreadCount));
router.get("/priority_top", asyncHandler(getTopPriorityNotifications));
router.get("/preferences", asyncHandler(getPreferences));
router.patch("/preferences", asyncHandler(updatePreferences));
router.get("/placement-recipients", asyncHandler(getPlacementRecipients));
router.get("/queue-health", asyncHandler(getQueueHealth));
router.post("/mark-read", asyncHandler(batchMarkRead));
router.post("/mark-all-read", asyncHandler(markAllRead));
router.post("/notify-all", serviceAuthMiddleware, asyncHandler(notifyAll));
router.post("/", serviceAuthMiddleware, asyncHandler(createNotification));
router.patch("/:id", asyncHandler(updateNotification));
router.delete("/:id", asyncHandler(deleteNotification));
router.get("/:id", asyncHandler(getNotification));

export default router;
