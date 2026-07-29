import { Router } from "express";
import multer from "multer";
import os from "os";
import { login, googleLogin, updateProfile, updatePassword, forgotPassword, resetPassword } from "../controllers/authController.js";

const router = Router();
const upload = multer({ dest: os.tmpdir() });

router.post("/login", login);
router.post("/google", googleLogin);
router.put("/profile", upload.single("avatar"), updateProfile);
router.put("/password", updatePassword);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

export default router;
