import { Router } from "express";
import { getBatches, createBatch, deleteBatch, getBatchById, startBatchCuring } from "../controllers/batchController.js";

const router = Router();

router.get("/", getBatches);
router.get("/:id", getBatchById);
router.post("/", createBatch);
router.post("/:id/curing", startBatchCuring);
router.delete("/:id", deleteBatch);

export default router;
