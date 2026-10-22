import { Request, Response } from "express";
import { prisma, getActiveUserId } from "../config/db.js";
import { getIO } from "../config/socket.js";
import type { PrismaClient } from "@prisma/client";

// Fetch notifications for the current user and/or active project
export const getNotifications = async (req: Request, res: Response) => {
  try {
    const userId = getActiveUserId(req);
    const projectId = req.headers["x-project-id"] as string;

    const whereClause: any = {
      OR: [
        ...(projectId ? [{ projectId }] : []),
        ...(userId ? [{ userId }] : []),
      ],
    };

    const notifications = await prisma.notification.findMany({
      where: whereClause.OR.length > 0 ? whereClause : {},
      orderBy: { createdAt: "desc" },
      take: 40,
    });

    const unreadCount = await prisma.notification.count({
      where: {
        ...(whereClause.OR.length > 0 ? whereClause : {}),
        isRead: false,
      },
    });

    res.json({ notifications, unreadCount });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    res.status(500).json({ error: "Failed to fetch notifications" });
  }
};

// Mark a single notification as read
export const markNotificationRead = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const notification = await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
    res.json(notification);
  } catch (error) {
    console.error("Error marking notification read:", error);
    res.status(500).json({ error: "Failed to mark notification read" });
  }
};

// Mark all notifications as read for current project / user
export const markAllNotificationsRead = async (req: Request, res: Response) => {
  try {
    const userId = getActiveUserId(req);
    const projectId = req.headers["x-project-id"] as string;

    const whereClause: any = {
      OR: [
        ...(projectId ? [{ projectId }] : []),
        ...(userId ? [{ userId }] : []),
      ],
    };

    await prisma.notification.updateMany({
      where: whereClause.OR.length > 0 ? whereClause : {},
      data: { isRead: true },
    });

    res.json({ success: true });
  } catch (error) {
    console.error("Error marking all notifications read:", error);
    res.status(500).json({ error: "Failed to mark notifications read" });
  }
};

// System helper: Triggered when any test is completed or updated
export async function notifyTestResultCompleted({
  brickId,
  testName,
  summary,
}: {
  brickId: string;
  testName: string;
  summary: string;
}) {
  try {
    // 1. Fetch brick with batch and project details
    const brick = await prisma.brick.findUnique({
      where: { id: brickId },
      include: {
        batch: {
          select: {
            id: true,
            batch_name: true,
            batch_code: true,
            projectId: true,
          },
        },
      },
    });

    if (!brick || !brick.batch?.projectId) return;

    const projectId = brick.batch.projectId;

    // 2. Create notification record in DB
    const notification = await prisma.notification.create({
      data: {
        projectId,
        title: `Test Completed: ${testName}`,
        message: `${brick.brick_name} (${brick.batch.batch_code}) — ${summary}`,
        type: "test_completed",
        link: `/bricks/${brickId}`,
        isRead: false,
      },
    });

    // 3. Find or create workspace group chat for automated announcement
    let conversation = await prisma.conversation.findFirst({
      where: { projectId, type: "group" },
    });

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          type: "group",
          name: "Workspace Chat",
          projectId,
          participantIds: [],
        },
      });
    }

    // 4. Insert automated announcement message into workspace chat
    // Use a standard 24-char ObjectId for the system sender
    const systemSenderId = "000000000000000000000001";
    const announcementContent = `🧪 **Test Result Completed: ${testName}**\nBrick: **${brick.brick_name}** (Batch: ${brick.batch.batch_name})\nResult: ${summary}`;

    const chatMessage = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: systemSenderId,
        senderName: "Lab Automation",
        senderAvatar: "/logo.png",
        content: announcementContent,
      },
    });

    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    });

    // 5. Broadcast real-time alerts via Socket.io
    const io = getIO();
    if (io) {
      // Broadcast toast alert & notification dot update to everyone in this workspace
      io.to(`project:${projectId}`).emit("notification:new", notification);

      // Broadcast chat message to the active chat room
      io.to(`conversation:${conversation.id}`).emit("message:received", chatMessage);

      // Broadcast message notification for unread dots/toast
      io.to(`project:${projectId}`).emit("message:notify", {
        message: chatMessage,
        conversationId: conversation.id,
        conversationType: "group",
        conversationName: "Workspace Chat",
      });
    }
  } catch (error) {
    console.error("Failed to broadcast test completed notification:", error);
  }
}
