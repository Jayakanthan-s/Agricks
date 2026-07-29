import { Request, Response } from "express";
import { prisma, getActiveProjectId, getActiveUserId } from "../config/db.js";
import { logActivity } from "../utils/activityLogger.js";

export async function getMaterials(req: Request, res: Response): Promise<void> {
  try {
    const projectId = await getActiveProjectId(req);
    const materials = await prisma.material.findMany({
      where: { projectId },
      orderBy: { name: "asc" },
    });
    res.json(materials);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch materials" });
  }
}

export async function createMaterial(req: Request, res: Response): Promise<void> {
  try {
    const { name, description } = req.body;
    if (!name) {
      res.status(400).json({ error: "Material name is required" });
      return;
    }
    const projectId = await getActiveProjectId(req);
    const material = await prisma.material.create({
      data: { name, description, projectId },
    });

    const userId = getActiveUserId(req);
    await logActivity({
      projectId,
      userId,
      action: "created_material",
      description: `Added new material "${material.name}"`,
      entityType: "Material",
      entityId: material.id,
    });

    res.status(201).json(material);
  } catch (error: any) {
    if (error?.code === "P2002") {
      res.status(400).json({ error: "Material with this name already exists in this project" });
      return;
    }

    res.status(500).json({
      error: "Failed to create material",
      details: {
        code: error?.code,
        message: error?.message,
      },
    });
  }
}

export async function updateMaterial(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const materialId = Array.isArray(id) ? id[0] : id;
    if (!materialId) {
      res.status(400).json({ error: "Material id is required" });
      return;
    }
    const { name, description } = req.body;
    if (!name) {
      res.status(400).json({ error: "Material name is required" });
      return;
    }

    // Fetch old material to calculate diffs
    const oldMaterial = await prisma.material.findUnique({ where: { id: materialId } });

    const material = await prisma.material.update({
      where: { id: materialId },
      data: { name, description },
    });

    // Compute diffs
    const changes: string[] = [];
    if (oldMaterial) {
      if (oldMaterial.name !== material.name) changes.push(`name to "${material.name}"`);
      if (oldMaterial.description !== material.description && (oldMaterial.description || material.description)) {
        changes.push(`description`);
      }
    }
    const diffString = changes.length > 0 ? ` (Changed: ${changes.join(", ")})` : "";

    const projectId = await getActiveProjectId(req);
    const userId = getActiveUserId(req);
    await logActivity({
      projectId,
      userId,
      action: "updated_material",
      description: `Updated material "${oldMaterial?.name || material.name}"${diffString}`,
      entityType: "Material",
      entityId: material.id,
    });

    res.json(material);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to update material" });
  }
}

export async function deleteMaterial(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const materialId = Array.isArray(id) ? id[0] : id;
    if (!materialId) {
      res.status(400).json({ error: "Material id is required" });
      return;
    }
    await prisma.material.delete({
      where: { id: materialId },
    });

    const projectId = await getActiveProjectId(req);
    const userId = getActiveUserId(req);
    await logActivity({
      projectId,
      userId,
      action: "deleted_material",
      description: `Deleted a material`,
      entityType: "Material",
      entityId: materialId,
    });

    res.json({ message: "Material deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete material" });
  }
}
