import { prisma } from "../config/db.js";

interface LogActionArgs {
    projectId: string;
    userId?: string;
    action: string;
    description: string;
    entityType: string;
    entityId?: string;
}

export async function logActivity({
    projectId,
    userId,
    action,
    description,
    entityType,
    entityId,
}: LogActionArgs) {
    try {
        await prisma.activityLog.create({
            data: {
                projectId,
                userId,
                action,
                description,
                entityType,
                entityId,
            },
        });
    } catch (err) {
        console.error("Failed to write ActivityLog:", err);
    }
}
