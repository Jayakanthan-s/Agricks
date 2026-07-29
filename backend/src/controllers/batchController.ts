import { Request, Response } from "express";
import { prisma, getActiveProjectId, getActiveUserId } from "../config/db.js";
import { logActivity } from "../utils/activityLogger.js";

export async function getBatches(req: Request, res: Response): Promise<void> {
  try {
    const projectId = await getActiveProjectId(req);
    const batches = await prisma.batch.findMany({
      where: { projectId },
      include: {
        materials: {
          include: {
            material: true,
          },
        },
        _count: {
          select: { bricks: true },
        },
      },
      orderBy: { casting_date: "desc" },
    });
    res.json(batches);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch batches" });
  }
}

export async function createBatch(req: Request, res: Response): Promise<void> {
  const { batch_name, batch_code, casting_date, number_of_bricks, materials } = req.body;

  if (!batch_name || !batch_code || !casting_date || !number_of_bricks || !materials || !Array.isArray(materials)) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const numBricks = parseInt(number_of_bricks);
  if (isNaN(numBricks) || numBricks <= 0) {
    res.status(400).json({ error: "Number of bricks must be a positive integer" });
    return;
  }

  try {
    const projectId = await getActiveProjectId(req);
    // Validate unique batch_code inside the project
    const existing = await prisma.batch.findFirst({
      where: {
        projectId,
        batch_code,
      },
    });
    if (existing) {
      res.status(400).json({ error: `Batch ID/Prefix '${batch_code}' is already in use in this project.` });
      return;
    }

    // Run creation inside a transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create the Batch
      const batch = await tx.batch.create({
        data: {
          batch_name,
          batch_code,
          casting_date: new Date(casting_date),
          number_of_bricks: numBricks,
          projectId,
        },
      });

      // 2. Link Materials
      for (const mat of materials) {
        await tx.batchMaterial.create({
          data: {
            batch_id: batch.id,
            material_id: mat.material_id || null,
            material_name: mat.material_name,
            weight: mat.weight !== undefined && mat.weight !== null ? parseFloat(mat.weight) : null,
            volume: mat.volume !== undefined && mat.volume !== null ? parseFloat(mat.volume) : null,
          },
        });
      }

      // 3. Generate Bricks (e.g. A1, A2...)
      const bricksData = [];
      for (let i = 1; i <= numBricks; i++) {
        const brickName = `${batch_code}${i}`;
        bricksData.push({
          brick_name: brickName,
          batch_id: batch.id,
          casting_date: new Date(casting_date),
          status: "Created",
        });
      }

      await tx.brick.createMany({
        data: bricksData,
      });

      return batch;
    });

    // Fetch the complete batch info to return
    const completeBatch = await prisma.batch.findUnique({
      where: { id: result.id },
      include: {
        materials: {
          include: {
            material: true,
          },
        },
        bricks: true,
      },
    });

    const userId = getActiveUserId(req);
    await logActivity({
      projectId,
      userId,
      action: "created_batch",
      description: `Created new batch "${completeBatch?.batch_code}" with ${numBricks} bricks`,
      entityType: "Batch",
      entityId: completeBatch?.id,
    });

    res.status(201).json(completeBatch);
  } catch (error: any) {
    console.error("Batch creation failed:", error);
    res.status(500).json({ error: "Failed to create batch: " + error.message });
  }
}

export async function deleteBatch(req: Request, res: Response): Promise<void> {
  const batchId = req.params.id as string;
  try {
    // Cascading delete is set in Prisma, so deleting the batch will delete related Bricks and BatchMaterials
    await prisma.batch.delete({
      where: { id: batchId },
    });
    const projectId = await getActiveProjectId(req);
    const userId = getActiveUserId(req);
    await logActivity({
      projectId,
      userId,
      action: "deleted_batch",
      description: `Deleted a batch`,
      entityType: "Batch",
      entityId: batchId,
    });

    res.json({ message: "Batch and all related bricks deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete batch" });
  }
}

export async function getBatchById(req: Request, res: Response): Promise<void> {
  const batchId = req.params.id as string;
  try {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      include: {
        materials: {
          include: {
            material: true,
          },
        },
        bricks: {
          include: {
            ctmTest: true,
            flexuralTest: true,
            waterAbsorptionTest: true,
            acidCuringTest: true,
          },
        },
      },
    });
    if (!batch) {
      res.status(404).json({ error: "Batch not found" });
      return;
    }
    res.json(batch);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to fetch batch details: " + error.message });
  }
}

export async function startBatchCuring(req: Request, res: Response): Promise<void> {
  const batchId = req.params.id as string;
  const { curing_start, curing_days } = req.body;

  try {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      include: { bricks: true },
    });

    if (!batch) {
      res.status(404).json({ error: "Batch not found" });
      return;
    }

    const startDate = curing_start ? new Date(curing_start) : new Date();
    const days = curing_days !== undefined && curing_days !== "" ? parseInt(curing_days) : 28;
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + days);

    // Update all bricks in the batch to "Curing" and set start/end dates
    await prisma.brick.updateMany({
      where: { batch_id: batchId },
      data: {
        curing_start: startDate,
        curing_end: endDate,
        status: "Curing",
      },
    });

    res.json({ message: `Curing started successfully for all ${(batch as any).bricks.length} bricks in batch.` });
  } catch (error: any) {
    res.status(500).json({ error: "Failed to start batch curing: " + error.message });
  }
}
