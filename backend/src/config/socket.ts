import { Server as SocketIOServer, Socket } from "socket.io";
import { Server as HttpServer } from "http";
import { prisma } from "../config/db.js";

// Track online users: userId -> Set of socket IDs
const onlineUsers = new Map<string, Set<string>>();

let ioInstance: SocketIOServer | null = null;

export function getIO(): SocketIOServer | null {
  return ioInstance;
}

export function initializeSocket(httpServer: HttpServer) {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  ioInstance = io;

  io.on("connection", (socket: Socket) => {
    console.log(`[socket.io] Client connected: ${socket.id}`);

    // User comes online
    socket.on("user:online", (userId: string) => {
      if (!userId) return;
      if (!onlineUsers.has(userId)) {
        onlineUsers.set(userId, new Set());
      }
      onlineUsers.get(userId)!.add(socket.id);
      socket.data.userId = userId;

      // Join individual user room for targeted notifications & DMs
      socket.join(`user:${userId}`);

      // Broadcast online users list
      const onlineList = Array.from(onlineUsers.keys());
      io.emit("users:online", onlineList);
    });

    // Join a project/workspace room for broadcast notifications
    socket.on("project:join", (projectId: string) => {
      if (projectId) {
        socket.join(`project:${projectId}`);
      }
    });

    // Leave a project/workspace room
    socket.on("project:leave", (projectId: string) => {
      if (projectId) {
        socket.leave(`project:${projectId}`);
      }
    });

    // Join a conversation room
    socket.on("conversation:join", (conversationId: string) => {
      if (conversationId) {
        socket.join(`conversation:${conversationId}`);
      }
    });

    // Leave a conversation room
    socket.on("conversation:leave", (conversationId: string) => {
      if (conversationId) {
        socket.leave(`conversation:${conversationId}`);
      }
    });

    // Handle sending a message via socket (real-time)
    socket.on("message:send", async (data: {
      conversationId: string;
      senderId: string;
      content: string;
      replyToId?: string;
      replyToSenderName?: string;
      replyToContent?: string;
    }) => {
      try {
        const user = await prisma.user.findUnique({
          where: { id: data.senderId },
        });
        if (!user) return;

        const conv = await prisma.conversation.findUnique({
          where: { id: data.conversationId },
        });
        if (!conv) return;

        // Determine if message is already delivered (if recipient/teammates are online)
        let initialStatus = "sent";
        if (conv.type === "dm") {
          const otherUserId = conv.participantIds.find((pid) => pid !== data.senderId);
          if (otherUserId && onlineUsers.has(otherUserId)) {
            initialStatus = "delivered";
          }
        } else {
          const hasOnlineMember = Array.from(onlineUsers.keys()).some((uid) => uid !== data.senderId);
          if (hasOnlineMember) {
            initialStatus = "delivered";
          }
        }

        const message = await prisma.message.create({
          data: {
            conversationId: data.conversationId,
            senderId: data.senderId,
            senderName: user.name || user.email,
            senderAvatar: user.avatar,
            content: data.content,
            replyToId: data.replyToId || null,
            replyToSenderName: data.replyToSenderName || null,
            replyToContent: data.replyToContent || null,
            status: initialStatus,
          },
        });

        // Update conversation timestamp
        const conversation = await prisma.conversation.update({
          where: { id: data.conversationId },
          data: { updatedAt: new Date() },
        });

        // Broadcast message to the conversation room
        io.to(`conversation:${data.conversationId}`).emit("message:received", message);

        // Notify participants / project members about the new message for notification dots and toast alerts
        const notificationPayload = {
          message,
          conversationId: data.conversationId,
          conversationType: conversation.type,
          conversationName: conversation.name || user.name || "Direct Message",
        };

        if (conversation.type === "dm") {
          conversation.participantIds.forEach((pid) => {
            if (pid !== data.senderId) {
              io.to(`user:${pid}`).emit("message:notify", notificationPayload);
            }
          });
        } else if (conversation.projectId) {
          socket.to(`project:${conversation.projectId}`).emit("message:notify", notificationPayload);
        }
      } catch (err) {
        console.error("[socket.io] Error sending message:", err);
        socket.emit("message:error", { error: "Failed to send message" });
      }
    });

    // Handle read receipt via socket (real-time)
    socket.on("message:read", async (data: { conversationId: string; userId: string }) => {
      try {
        if (!data.conversationId || !data.userId) return;

        // Mark unread messages sent by others in this conversation as read
        await prisma.message.updateMany({
          where: {
            conversationId: data.conversationId,
            senderId: { not: data.userId },
          },
          data: {
            status: "read",
          },
        });

        const conv = await prisma.conversation.findUnique({
          where: { id: data.conversationId },
        });

        const payload = {
          conversationId: data.conversationId,
          readByUserId: data.userId,
        };

        // Broadcast read status to everyone in this conversation
        io.to(`conversation:${data.conversationId}`).emit("messages:read", payload);

        // Also broadcast to each participant's user room and project room
        if (conv?.participantIds?.length) {
          conv.participantIds.forEach((pid) => {
            io.to(`user:${pid}`).emit("messages:read", payload);
          });
        }
        if (conv?.projectId) {
          io.to(`project:${conv.projectId}`).emit("messages:read", payload);
        }
      } catch (err) {
        console.error("[socket.io] Error updating read receipts:", err);
      }
    });

    // Handle message deletion via socket (real-time)
    socket.on("message:delete", async (data: {
      messageId: string;
      conversationId: string;
      userId: string;
    }) => {
      try {
        const message = await prisma.message.findUnique({
          where: { id: data.messageId },
        });
        if (!message) return;

        // Verify sender (or allow if admin)
        if (message.senderId !== data.userId) {
          socket.emit("message:error", { error: "Unauthorized to delete this message" });
          return;
        }

        const updated = await prisma.message.update({
          where: { id: data.messageId },
          data: {
            isDeleted: true,
            content: "This message was deleted",
            fileUrl: null,
            fileName: null,
          },
        });

        // Broadcast deletion event to the room
        io.to(`conversation:${data.conversationId}`).emit("message:deleted", {
          messageId: data.messageId,
          conversationId: data.conversationId,
          message: updated,
        });
      } catch (err) {
        console.error("[socket.io] Error deleting message:", err);
        socket.emit("message:error", { error: "Failed to delete message" });
      }
    });

    // Handle batch message deletion via socket (real-time)
    socket.on("messages:delete_batch", async (data: {
      messageIds: string[];
      conversationId: string;
      userId: string;
    }) => {
      try {
        if (!data.messageIds?.length) return;

        await prisma.message.updateMany({
          where: {
            id: { in: data.messageIds },
            senderId: data.userId,
          },
          data: {
            isDeleted: true,
            content: "This message was deleted",
            fileUrl: null,
            fileName: null,
          },
        });

        io.to(`conversation:${data.conversationId}`).emit("messages:batch_deleted", {
          messageIds: data.messageIds,
          conversationId: data.conversationId,
        });
      } catch (err) {
        console.error("[socket.io] Error in batch deleting messages:", err);
        socket.emit("message:error", { error: "Failed to delete selected messages" });
      }
    });

    // Typing indicator
    socket.on("typing:start", (data: { conversationId: string; userName: string }) => {
      socket.to(`conversation:${data.conversationId}`).emit("typing:update", {
        userName: data.userName,
        isTyping: true,
      });
    });

    socket.on("typing:stop", (data: { conversationId: string; userName: string }) => {
      socket.to(`conversation:${data.conversationId}`).emit("typing:update", {
        userName: data.userName,
        isTyping: false,
      });
    });

    // Handle disconnect
    socket.on("disconnect", () => {
      const userId = socket.data.userId;
      if (userId && onlineUsers.has(userId)) {
        onlineUsers.get(userId)!.delete(socket.id);
        if (onlineUsers.get(userId)!.size === 0) {
          onlineUsers.delete(userId);
        }
      }

      const onlineList = Array.from(onlineUsers.keys());
      io.emit("users:online", onlineList);

      console.log(`[socket.io] Client disconnected: ${socket.id}`);
    });
  });

  return io;
}
