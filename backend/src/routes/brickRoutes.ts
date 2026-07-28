import { Router } from "express";
import multer from "multer";
import os from "os";
import {
  getBricks,
  getBrickById,
  updateBrickDetails,
  startCuring,
  deleteBrick,
} from "../controllers/brickController.js";

const router = Router();

// Multer upload middleware setup using system temp dir
const upload = multer({ dest: os.tmpdir() });

router.get("/", getBricks);
router.get("/:id", getBrickById);
router.put("/:id", upload.single("image"), updateBrickDetails);
router.post("/:id/curing", startCuring);
router.delete("/:id", deleteBrick);

export default router;
