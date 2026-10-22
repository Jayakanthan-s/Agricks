import { Router } from "express";
import multer from "multer";
import {
  getOrCreateGroupConversation,
  getOrCreateDMConversation,
  getUserConversations,
  getMessages,
  sendMessage,
  sendFileMessage,
  getWorkspaceMembers,
  deleteMessage,
  deleteMessagesBatch,
  markConversationMessagesRead,
} from "../controllers/chatController.js";

const router = Router();
const upload = multer({
  dest: "uploads/",
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit to allow all file types (archives, docs, media)
  },
});

// Get all conversations for current user
router.get("/conversations", getUserConversations);

// Get or create the group chat for the active project
router.get("/conversations/group", getOrCreateGroupConversation);

// Get or create a DM conversation with another user
router.get("/conversations/dm/:targetUserId", getOrCreateDMConversation);

// Mark all messages in a conversation as read
router.post("/conversations/:conversationId/read", markConversationMessagesRead);

// Get messages for a conversation (with pagination)
router.get("/messages/:conversationId", getMessages);

// Send a text message
router.post("/messages", sendMessage);

// Send a message with file attachment
router.post("/messages/file", upload.single("file"), sendFileMessage);

// Delete single message
router.delete("/messages/:messageId", deleteMessage);

// Batch delete selected messages
router.post("/messages/delete-batch", deleteMessagesBatch);

// Get workspace members for DM selection
router.get("/members", getWorkspaceMembers);

export default router;
