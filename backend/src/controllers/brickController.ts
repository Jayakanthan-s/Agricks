import { Request, Response } from "express";
import { prisma, getActiveProjectId, getActiveUserId } from "../config/db.js";
import { logActivity } from "../utils/activityLogger.js";
import { uploadImage } from "../config/cloudinary.js";
import fs from "fs";

/**
 * Dynamically computes and updates the status of a brick.
 */
export async function calculateAndStoreBrickStatus(brickId: string, txClient?: any): Promise<string> {
  const db = txClient || prisma;
  const brick = await db.brick.findUnique({
    where: { id: brickId },
    include: {
      ctmTest: true,
      flexuralTest: true,
      waterAbsorptionTest: true,
      acidCuringTest: true,
    },
  });

  if (!brick) return "Created";

  let status = "Created";
  const now = new Date();

  // 1. Curing stage check
  if (brick.curing_start && brick.curing_end) {
    const end = new Date(brick.curing_end);
    if (now < end) {
      status = "Curing";
    } else {
      status = "Ready for Testing";
    }
  }

  // 2. Measurements check (Length, Breadth, Height, Weight)
  const hasMeasurements = brick.length !== null && brick.breadth !== null && brick.height !== null && brick.weight !== null;
  if (hasMeasurements && status === "Ready for Testing") {
    status = "Measurements Added";
  }

  // 3. Testing modules check
  const ctmDone = !!brick.ctmTest;
  const flexDone = !!brick.flexuralTest;
  const waterRunning = brick.waterAbsorptionTest && brick.waterAbsorptionTest.wet_weight === null;
  const waterDone = brick.waterAbsorptionTest && brick.waterAbsorptionTest.wet_weight !== null;
  const acidRunning = brick.acidCuringTest && brick.acidCuringTest.load === null;
  const acidDone = brick.acidCuringTest && brick.acidCuringTest.load !== null;

  if (waterRunning) {
    status = "Water Test Running";
  } else if (acidRunning) {
    status = "Acid Curing Active";
  } else if (ctmDone && flexDone && waterDone && acidDone) {
    status = "Completed";
  } else if (ctmDone || flexDone || waterDone || acidDone) {
    const completedParts = [];
    if (ctmDone) completedParts.push("CTM");
    if (flexDone) completedParts.push("Flexural");
    if (waterDone) completedParts.push("Water");
    if (acidDone) completedParts.push("Acid");
    status = `${completedParts.join(" & ")} Completed`;
  }

  await db.brick.update({
    where: { id: brickId },
    data: { status },
  });

  return status;
}

export async function getBricks(req: Request, res: Response): Promise<void> {
  try {
    const { status, batchId, materialId, search } = req.query;
    const projectId = await getActiveProjectId(req);

    const whereClause: any = {
      batch: {
        projectId: projectId
      }
    };

    if (status) {
      whereClause.status = String(status);
    }
    if (batchId) {
      whereClause.batch_id = String(batchId);
    }
    if (materialId) {
      // Find batches that contain this material
      const batchMaterials = await prisma.batchMaterial.findMany({
        where: { material_id: String(materialId) },
        select: { batch_id: true },
      });
      const eligibleBatchIds = batchMaterials.map((bm) => bm.batch_id);
      whereClause.batch_id = { in: eligibleBatchIds };
    }
    if (search) {
      whereClause.OR = [
        { brick_name: { contains: String(search), mode: "insensitive" } },
        { batch: { batch_name: { contains: String(search), mode: "insensitive" } } },
      ];
    }

    const bricks = await prisma.brick.findMany({
      where: whereClause,
      include: {
        batch: {
          include: {
            materials: {
              include: {
                material: true,
              },
            },
          },
        },
        ctmTest: true,
        flexuralTest: true,
        waterAbsorptionTest: true,
        acidCuringTest: true,
      },
      orderBy: { brick_name: "asc" },
    });

    res.json(bricks);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to fetch bricks: " + error.message });
  }
}

export async function getBrickById(req: Request, res: Response): Promise<void> {
  const brickId = req.params.id as string;
  try {
    const brick = await prisma.brick.findUnique({
      where: { id: brickId },
      include: {
        batch: {
          include: {
            materials: {
              include: {
                material: true,
              },
            },
          },
        },
        ctmTest: true,
        flexuralTest: true,
        waterAbsorptionTest: true,
        acidCuringTest: true,
        customTests: true,
      },
    });

    if (!brick) {
      res.status(404).json({ error: "Brick not found" });
      return;
    }

    res.json(brick);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to fetch brick: " + error.message });
  }
}

export async function updateBrickDetails(req: Request, res: Response): Promise<void> {
  const brickId = req.params.id as string;
  const { length, breadth, height, weight, remarks } = req.body;

  try {
    const parsedLength = length !== undefined && length !== "" ? parseFloat(length) : null;
    const parsedBreadth = breadth !== undefined && breadth !== "" ? parseFloat(breadth) : null;
    const parsedHeight = height !== undefined && height !== "" ? parseFloat(height) : null;
    const parsedWeight = weight !== undefined && weight !== "" ? parseFloat(weight) : null;

    const data: any = {
      remarks: remarks || null,
      length: parsedLength,
      breadth: parsedBreadth,
      height: parsedHeight,
      weight: parsedWeight,
    };

    if (req.file) {
      const imageUrl = await uploadImage(req.file);
      data.image = imageUrl;
    }

    const oldBrick = await prisma.brick.findUnique({ where: { id: brickId } });

    const updatedBrick = await prisma.brick.update({
      where: { id: brickId },
      data,
    });

    // Re-evaluate status automatically
    await calculateAndStoreBrickStatus(brickId);

    const completeBrick = await prisma.brick.findUnique({
      where: { id: brickId },
      include: {
        batch: {
          include: {
            materials: {
              include: {
                material: true,
              },
            },
          },
        },
        ctmTest: true,
        flexuralTest: true,
        waterAbsorptionTest: true,
        acidCuringTest: true,
        customTests: true,
      },
    });

    // Construct detailed diffs for the audit log
    const changes: string[] = [];
    if (oldBrick) {
      if (oldBrick.length !== updatedBrick.length) changes.push(`length (${oldBrick.length ?? 'null'} → ${updatedBrick.length ?? 'null'})`);
      if (oldBrick.breadth !== updatedBrick.breadth) changes.push(`breadth (${oldBrick.breadth ?? 'null'} → ${updatedBrick.breadth ?? 'null'})`);
      if (oldBrick.height !== updatedBrick.height) changes.push(`height (${oldBrick.height ?? 'null'} → ${updatedBrick.height ?? 'null'})`);
      if (oldBrick.weight !== updatedBrick.weight) changes.push(`weight (${oldBrick.weight ?? 'null'} → ${updatedBrick.weight ?? 'null'})`);
      if (req.file) changes.push(`imagery`);
      if (oldBrick.remarks !== updatedBrick.remarks && (oldBrick.remarks || updatedBrick.remarks)) changes.push(`remarks`);
    }

    const diffString = changes.length > 0 ? `. Changed: ${changes.join(", ")}` : "";

    const projectId = await getActiveProjectId(req);
    const userId = getActiveUserId(req);
    await logActivity({
      projectId,
      userId,
      action: "updated_brick",
      description: `Updated properties for brick ${completeBrick?.brick_name}${diffString}`,
      entityType: "Brick",
      entityId: brickId,
    });

    res.json(completeBrick);
  } catch (error: any) {
    // Cleanup upload file if error occurs
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: "Failed to update brick: " + error.message });
  }
}

export async function startCuring(req: Request, res: Response): Promise<void> {
  const brickId = req.params.id as string;
  const { curing_start, curing_days } = req.body;

  try {
    const startDate = curing_start ? new Date(curing_start) : new Date();
    const days = curing_days !== undefined && curing_days !== "" ? parseInt(curing_days) : 28;
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + days); // Curing duration from input

    await prisma.brick.update({
      where: { id: brickId },
      data: {
        curing_start: startDate,
        curing_end: endDate,
      },
    });

    await calculateAndStoreBrickStatus(brickId);

    const completeBrick = await prisma.brick.findUnique({
      where: { id: brickId },
      include: {
        batch: true,
        ctmTest: true,
        flexuralTest: true,
        waterAbsorptionTest: true,
        acidCuringTest: true,
        customTests: true,
      },
    });

    res.json(completeBrick);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to start curing: " + error.message });
  }
}

export async function deleteBrick(req: Request, res: Response): Promise<void> {
  const brickId = req.params.id as string;
  try {
    await prisma.brick.delete({
      where: { id: brickId },
    });
    res.json({ message: "Brick deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete brick" });
  }
}
