import { Request, Response } from "express";
import { prisma, getActiveUserId } from "../config/db.js";
import { getIO } from "../config/socket.js";
import type { PrismaClient } from "@prisma/client";

// Get or create the workspace group conversation for the project
export const getOrCreateGroupConversation = async (req: Request, res: Response) => {
  try {
    const projectId = req.headers["x-project-id"] as string;
    if (!projectId) return res.status(400).json({ error: "Project ID required" });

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

    res.json(conversation);
  } catch (error) {
    console.error("Error getting group conversation:", error);
    res.status(500).json({ error: "Failed to get conversation" });
  }
};

// Get or create a DM conversation between two users
export const getOrCreateDMConversation = async (req: Request, res: Response) => {
  try {
    const userId = getActiveUserId(req);
    const targetUserId = req.params.targetUserId as string;

    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    if (!targetUserId) return res.status(400).json({ error: "Target user ID required" });

    // Look for an existing DM between these two users
    const existing = await prisma.conversation.findFirst({
      where: {
        type: "dm",
        AND: [
          { participantIds: { has: userId } },
          { participantIds: { has: targetUserId } },
        ],
      },
    });

    if (existing) return res.json(existing);

    // Create a new DM conversation
    const conversation = await prisma.conversation.create({
      data: {
        type: "dm",
        participantIds: [userId, targetUserId],
      },
    });

    res.json(conversation);
  } catch (error) {
    console.error("Error getting DM conversation:", error);
    res.status(500).json({ error: "Failed to get DM conversation" });
  }
};

// Get all conversations for the current user (group + DMs)
export const getUserConversations = async (req: Request, res: Response) => {
  try {
    const userId = getActiveUserId(req);
    const projectId = req.headers["x-project-id"] as string;

    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const conversations = await prisma.conversation.findMany({
      where: {
        OR: [
          { projectId, type: "group" },
          { type: "dm", participantIds: { has: userId } },
        ],
      },
      include: {
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    // For each conversation, calculate unreadCount and enrich DM user profile
    const enriched = await Promise.all(
      conversations.map(async (conv) => {
        const unreadCount = await prisma.message.count({
          where: {
            conversationId: conv.id,
            senderId: { not: userId },
            status: { in: ["sent", "delivered"] },
            isDeleted: false,
          },
        });

        if (conv.type === "dm") {
          const otherUserId = conv.participantIds.find((id) => id !== userId);
          if (otherUserId) {
            const otherUser = await prisma.user.findUnique({
              where: { id: otherUserId },
              select: { id: true, name: true, email: true, avatar: true },
            });
            return { ...conv, otherUser, unreadCount };
          }
        }
        return { ...conv, unreadCount };
      })
    );

    res.json(enriched);
  } catch (error) {
    console.error("Error fetching conversations:", error);
    res.status(500).json({ error: "Failed to fetch conversations" });
  }
};

// Get messages for a conversation (paginated)
export const getMessages = async (req: Request, res: Response) => {
  try {
    const conversationId = req.params.conversationId as string;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;

    const messages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
      skip,
      take: limit,
    });

    const total = await prisma.message.count({ where: { conversationId } });

    res.json({ messages, total, page, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    console.error("Error fetching messages:", error);
    res.status(500).json({ error: "Failed to fetch messages" });
  }
};

// Send a text message (also called via Socket.io, but available as REST fallback)
export const sendMessage = async (req: Request, res: Response) => {
  try {
    const userId = getActiveUserId(req);
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const { conversationId, content, replyToId, replyToSenderName, replyToContent } = req.body;
    if (!conversationId || !content) {
      return res.status(400).json({ error: "conversationId and content required" });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const message = await prisma.message.create({
      data: {
        conversationId,
        senderId: userId,
        senderName: user.name || user.email,
        senderAvatar: user.avatar,
        content,
        replyToId: replyToId || null,
        replyToSenderName: replyToSenderName || null,
        replyToContent: replyToContent || null,
      },
    });

    // Update conversation timestamp
    const conversation = await prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    const io = getIO();
    if (io) {
      io.to(`conversation:${conversationId}`).emit("message:received", message);
      const payload = {
        message,
        conversationId,
        conversationType: conversation.type,
        conversationName: conversation.name || user.name || "Direct Message",
      };
      if (conversation.type === "dm") {
        conversation.participantIds.forEach((pid) => {
          if (pid !== userId) io.to(`user:${pid}`).emit("message:notify", payload);
        });
      } else if (conversation.projectId) {
        io.to(`project:${conversation.projectId}`).emit("message:notify", payload);
      }
    }

    res.json(message);
  } catch (error) {
    console.error("Error sending message:", error);
    res.status(500).json({ error: "Failed to send message" });
  }
};

// Send a message with a file attachment
export const sendFileMessage = async (req: Request, res: Response) => {
  try {
    const userId = getActiveUserId(req);
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const { conversationId, content, replyToId, replyToSenderName, replyToContent } = req.body;
    const file = req.file;

    if (!conversationId) {
      return res.status(400).json({ error: "conversationId required" });
    }
    if (!file && !content) {
      return res.status(400).json({ error: "content or file required" });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: "User not found" });

    let fileUrl: string | undefined;
    let fileName: string | undefined;
    let fileType: string | undefined;

    if (file) {
      const { uploadImage } = await import("../config/cloudinary.js");
      fileUrl = await uploadImage(file);
      fileName = file.originalname;
      if (file.mimetype.startsWith("image/")) {
        fileType = "image";
      } else if (file.mimetype.startsWith("video/")) {
        fileType = "video";
      } else if (file.mimetype.startsWith("audio/")) {
        fileType = "audio";
      } else {
        fileType = "document";
      }
    }

    const message = await prisma.message.create({
      data: {
        conversationId,
        senderId: userId,
        senderName: user.name || user.email,
        senderAvatar: user.avatar,
        content: content || null,
        fileUrl: fileUrl || null,
        fileName: fileName || null,
        fileType: fileType || null,
        replyToId: replyToId || null,
        replyToSenderName: replyToSenderName || null,
        replyToContent: replyToContent || null,
        status: "sent",
      },
    });

    const conversation = await prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    const io = getIO();
    if (io) {
      io.to(`conversation:${conversationId}`).emit("message:received", message);
      const payload = {
        message,
        conversationId,
        conversationType: conversation.type,
        conversationName: conversation.name || user.name || "Direct Message",
      };
      if (conversation.type === "dm") {
        conversation.participantIds.forEach((pid) => {
          if (pid !== userId) io.to(`user:${pid}`).emit("message:notify", payload);
        });
      } else if (conversation.projectId) {
        io.to(`project:${conversation.projectId}`).emit("message:notify", payload);
      }
    }

    res.json(message);
  } catch (error) {
    console.error("Error sending file message:", error);
    res.status(500).json({ error: "Failed to send file message" });
  }
};

// Get workspace members for DM list
export const getWorkspaceMembers = async (req: Request, res: Response) => {
  try {
    const userId = getActiveUserId(req);
    const projectId = req.headers["x-project-id"] as string;

    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    if (!projectId) return res.status(400).json({ error: "Project ID required" });

    const members = await prisma.projectMember.findMany({
      where: { projectId },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatar: true, role: true },
        },
      },
    });

    // Filter out current user
    const otherMembers = members
      .map((m) => m.user)
      .filter((u) => u.id !== userId);

    res.json(otherMembers);
  } catch (error) {
    console.error("Error fetching workspace members:", error);
    res.status(500).json({ error: "Failed to fetch members" });
  }
};

// Delete a message (author or workspace admin)
export const deleteMessage = async (req: Request, res: Response) => {
  try {
    const userId = getActiveUserId(req);
    const messageId = req.params.messageId as string;

    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    if (!messageId) return res.status(400).json({ error: "messageId required" });

    const message = await prisma.message.findUnique({
      where: { id: messageId },
    });

    if (!message) return res.status(404).json({ error: "Message not found" });

    // Ensure the sender is the one deleting
    if (message.senderId !== userId) {
      return res.status(403).json({ error: "You can only delete your own messages" });
    }

    const updated = await prisma.message.update({
      where: { id: messageId },
      data: {
        isDeleted: true,
        content: "This message was deleted",
        fileUrl: null,
        fileName: null,
      },
    });

    // Broadcast deletion via Socket.io
    const io = getIO();
    if (io) {
      io.to(`conversation:${message.conversationId}`).emit("message:deleted", {
        messageId: message.id,
        conversationId: message.conversationId,
        message: updated,
      });
    }

    res.json({ success: true, message: updated });
  } catch (error) {
    console.error("Error deleting message:", error);
    res.status(500).json({ error: "Failed to delete message" });
  }
};

// Mark all unread messages in a conversation as read
export const markConversationMessagesRead = async (req: Request, res: Response) => {
  try {
    const userId = getActiveUserId(req);
    const conversationId = req.params.conversationId as string;

    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    if (!conversationId) return res.status(400).json({ error: "conversationId required" });

    await prisma.message.updateMany({
      where: {
        conversationId,
        senderId: { not: userId },
      },
      data: {
        status: "read",
      },
    });

    const conv = await prisma.conversation.findUnique({
      where: { id: conversationId },
    });

    const io = getIO();
    if (io) {
      const payload = {
        conversationId,
        readByUserId: userId,
      };
      io.to(`conversation:${conversationId}`).emit("messages:read", payload);
      if (conv?.participantIds?.length) {
        conv.participantIds.forEach((pid) => {
          io.to(`user:${pid}`).emit("messages:read", payload);
        });
      }
      if (conv?.projectId) {
        io.to(`project:${conv.projectId}`).emit("messages:read", payload);
      }
    }

    res.json({ success: true });
  } catch (error) {
    console.error("Error marking messages read:", error);
    res.status(500).json({ error: "Failed to mark messages as read" });
  }
};

// Batch delete selected messages
export const deleteMessagesBatch = async (req: Request, res: Response) => {
  try {
    const userId = getActiveUserId(req);
    const { messageIds, conversationId } = req.body;

    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    if (!Array.isArray(messageIds) || messageIds.length === 0) {
      return res.status(400).json({ error: "messageIds array required" });
    }

    // Only update messages sent by this user
    await prisma.message.updateMany({
      where: {
        id: { in: messageIds },
        senderId: userId,
      },
      data: {
        isDeleted: true,
        content: "This message was deleted",
        fileUrl: null,
        fileName: null,
      },
    });

    const io = getIO();
    if (io && conversationId) {
      io.to(`conversation:${conversationId}`).emit("messages:batch_deleted", {
        messageIds,
        conversationId,
      });
    }

    res.json({ success: true, count: messageIds.length });
  } catch (error) {
    console.error("Error batch deleting messages:", error);
    res.status(500).json({ error: "Failed to delete messages" });
  }
};
