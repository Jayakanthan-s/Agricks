import { Router } from "express";
import { login, googleLogin, updateProfile, updatePassword, forgotPassword, resetPassword } from "../controllers/authController.js";

const router = Router();

router.post("/login", login);
router.post("/google", googleLogin);
router.put("/profile", updateProfile);
router.put("/password", updatePassword);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

export default router;
