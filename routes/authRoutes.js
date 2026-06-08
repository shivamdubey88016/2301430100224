import express from "express";
import { login, serviceLogin, me } from "../controllers/authController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/login", login);
router.post("/service-login", serviceLogin);
router.get("/me", authMiddleware, me);

export default router;
