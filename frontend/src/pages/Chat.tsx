import React, { useEffect, useRef, useState, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { useNotifications } from "../context/NotificationContext";
import { api } from "../hooks/useApi";
import {
  MessageCircle,
  Send,
  Paperclip,
  Hash,
  Circle,
  X,
  ChevronLeft,
  Plus,
  Reply,
  Trash2,
  CornerDownRight,
  Ban,
  Check,
  CheckCheck,
  Copy,
  Download,
  CheckSquare,
  Square,
  Music,
  Maximize2,
  Eye,
  ZoomIn,
  ZoomOut,
  ExternalLink,
} from "lucide-react";

interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  content?: string;
  fileUrl?: string;
  fileName?: string;
  fileType?: string;
  replyToId?: string;
  replyToSenderName?: string;
  replyToContent?: string;
  isDeleted?: boolean;
  status?: "sent" | "delivered" | "read";
  createdAt: string;
}

interface Conversation {
  id: string;
  type: "group" | "dm";
  name?: string;
  projectId?: string;
  participantIds: string[];
  messages: Message[];
  otherUser?: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
  };
  updatedAt: string;
}

interface WorkspaceMember {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  role: string;
}

export const Chat: React.FC = () => {
  const { user } = useAuth();
  const { socket, onlineUsers, isConnected } = useSocket();
  const {
    unreadConversationMap,
    markConversationAsRead,
    setActiveConversationId,
    fetchUnreadChatCounts,
  } = useNotifications();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [showNewDM, setShowNewDM] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; message: Message } | null>(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [mediaPreviewModal, setMediaPreviewModal] = useState<{
    url: string;
    type: "image" | "video";
    name: string;
  } | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load conversations
  const loadConversations = useCallback(async () => {
    try {
      const res = await api.get("/chat/conversations");
      setConversations(res.data);
    } catch (err) {
      console.error("Failed to load conversations:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Ensure group chat exists and load conversations
  useEffect(() => {
    const init = async () => {
      try {
        await api.get("/chat/conversations/group");
        await loadConversations();
      } catch (err) {
        console.error("Failed to initialize chat:", err);
        setIsLoading(false);
      }
    };
    init();
  }, [loadConversations]);

  // Sync active conversation with NotificationContext and mark read
  useEffect(() => {
    setActiveConversationId(activeConversation?.id || null);
    if (activeConversation?.id) {
      markConversationAsRead(activeConversation.id);
    }
    return () => {
      setActiveConversationId(null);
    };
  }, [activeConversation, setActiveConversationId, markConversationAsRead]);

  // Leave chatroom and return to conversation/workspace selecting place
  const handleLeaveChatroom = useCallback(() => {
    if (activeConversation && socket) {
      socket.emit("conversation:leave", activeConversation.id);
    }
    setActiveConversation(null);
    setActiveConversationId(null);
    setShowSidebar(true);
    fetchUnreadChatCounts();
    loadConversations();
  }, [activeConversation, socket, setActiveConversationId, fetchUnreadChatCounts, loadConversations]);

  // Load workspace members
  useEffect(() => {
    const loadMembers = async () => {
      try {
        const res = await api.get("/chat/members");
        setMembers(res.data);
      } catch (err) {
        console.error("Failed to load members:", err);
      }
    };
    loadMembers();
  }, []);

  // Load messages when conversation changes
  useEffect(() => {
    if (!activeConversation) return;

    const loadMessages = async () => {
      setMessagesLoading(true);
      try {
        const res = await api.get(`/chat/messages/${activeConversation.id}`);
        setMessages(res.data.messages);

        // Mark messages as read immediately
        if (user) {
          socket?.emit("message:read", { conversationId: activeConversation.id, userId: user.id });
          api.post(`/chat/conversations/${activeConversation.id}/read`).catch(() => {});
        }
      } catch (err) {
        console.error("Failed to load messages:", err);
      } finally {
        setMessagesLoading(false);
      }
    };

    loadMessages();

    // Join socket room
    if (socket) {
      socket.emit("conversation:join", activeConversation.id);
    }

    return () => {
      if (socket) {
        socket.emit("conversation:leave", activeConversation.id);
      }
    };
  }, [activeConversation, socket]);

  // Listen for real-time messages
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (message: Message) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });

      // If we are looking at this conversation, mark it as read immediately
      if (activeConversation && activeConversation.id === message.conversationId && message.senderId !== user?.id) {
        socket?.emit("message:read", { conversationId: activeConversation.id, userId: user?.id });
        api.post(`/chat/conversations/${activeConversation.id}/read`).catch(() => {});
      }

      // Refresh conversations to update last message
      loadConversations();
    };

    const handleTyping = (data: { userName: string; isTyping: boolean }) => {
      if (data.isTyping) {
        setTypingUser(data.userName);
      } else {
        setTypingUser(null);
      }
    };

    const handleDeletedMessage = (data: { messageId: string }) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === data.messageId
            ? { ...m, isDeleted: true, content: "This message was deleted", fileUrl: undefined, fileName: undefined }
            : m
        )
      );
      loadConversations();
    };

    const handleBatchDeleted = (data: { messageIds: string[] }) => {
      setMessages((prev) =>
        prev.map((m) =>
          data.messageIds.includes(m.id)
            ? { ...m, isDeleted: true, content: "This message was deleted", fileUrl: undefined, fileName: undefined }
            : m
        )
      );
      loadConversations();
    };

    const handleMessagesRead = (data: { conversationId: string; readByUserId: string }) => {
      if (activeConversation?.id === data.conversationId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.senderId !== data.readByUserId ? { ...m, status: "read" } : m
          )
        );
      }
    };

    const handleNotify = () => {
      loadConversations();
      fetchUnreadChatCounts();
    };

    socket.on("message:received", handleNewMessage);
    socket.on("message:notify", handleNotify);
    socket.on("typing:update", handleTyping);
    socket.on("message:deleted", handleDeletedMessage);
    socket.on("messages:batch_deleted", handleBatchDeleted);
    socket.on("messages:read", handleMessagesRead);

    return () => {
      socket.off("message:received", handleNewMessage);
      socket.off("message:notify", handleNotify);
      socket.off("typing:update", handleTyping);
      socket.off("message:deleted", handleDeletedMessage);
      socket.off("messages:batch_deleted", handleBatchDeleted);
      socket.off("messages:read", handleMessagesRead);
    };
  }, [socket, loadConversations, activeConversation, user, fetchUnreadChatCounts]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Handle typing indicator
  const handleTyping = useCallback(() => {
    if (!socket || !activeConversation || !user) return;

    socket.emit("typing:start", {
      conversationId: activeConversation.id,
      userName: user.username,
    });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing:stop", {
        conversationId: activeConversation.id,
        userName: user.username,
      });
    }, 2000);
  }, [socket, activeConversation, user]);

  // Send message
  const sendMessage = async () => {
    if ((!newMessage.trim() && !selectedFile) || !activeConversation || !user) return;
    if (isSending) return;

    setIsSending(true);

    try {
      if (selectedFile) {
        // Send via REST with file upload
        const formData = new FormData();
        formData.append("conversationId", activeConversation.id);
        formData.append("file", selectedFile);
        if (newMessage.trim()) {
          formData.append("content", newMessage.trim());
        }
        if (replyingTo) {
          formData.append("replyToId", replyingTo.id);
          formData.append("replyToSenderName", replyingTo.senderName);
          formData.append("replyToContent", replyingTo.content || (replyingTo.fileUrl ? "Attachment" : ""));
        }

        const res = await api.post("/chat/messages/file", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });

        setMessages((prev) => {
          if (prev.some((m) => m.id === res.data.id)) return prev;
          return [...prev, res.data];
        });

        setSelectedFile(null);
        setFilePreview(null);
      } else {
        // Send via socket for real-time delivery
        socket?.emit("message:send", {
          conversationId: activeConversation.id,
          senderId: user.id,
          content: newMessage.trim(),
          replyToId: replyingTo?.id,
          replyToSenderName: replyingTo?.senderName,
          replyToContent: replyingTo?.content || (replyingTo?.fileUrl ? "Attachment" : undefined),
        });
      }

      setNewMessage("");
      setReplyingTo(null);

      // Stop typing indicator
      if (socket) {
        socket.emit("typing:stop", {
          conversationId: activeConversation.id,
          userName: user.username,
        });
      }
    } catch (err) {
      console.error("Failed to send message:", err);
    } finally {
      setIsSending(false);
    }
  };

  // Delete message
  const handleDeleteMessage = async (messageId: string) => {
    if (!activeConversation || !user) return;
    if (!window.confirm("Are you sure you want to delete this message?")) return;

    try {
      // Optimistic local update
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, isDeleted: true, content: "This message was deleted", fileUrl: undefined, fileName: undefined }
            : m
        )
      );

      // Real-time socket emit
      socket?.emit("message:delete", {
        messageId,
        conversationId: activeConversation.id,
        userId: user.id,
      });

      // REST fallback
      await api.delete(`/chat/messages/${messageId}`);
    } catch (err) {
      console.error("Failed to delete message:", err);
    }
  };

  // Close context menu on outside click or scroll
  useEffect(() => {
    const handleOutsideClick = (e: Event) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    window.addEventListener("click", handleOutsideClick);
    window.addEventListener("scroll", handleOutsideClick, true);
    return () => {
      window.removeEventListener("click", handleOutsideClick);
      window.removeEventListener("scroll", handleOutsideClick, true);
    };
  }, []);

  // Right-click context menu handler
  const handleContextMenu = (e: React.MouseEvent, msg: Message) => {
    e.preventDefault();
    const x = Math.min(e.clientX, window.innerWidth - 230);
    const y = Math.min(e.clientY, window.innerHeight - 270);
    setContextMenu({ x, y, message: msg });
  };

  // Toggle selection for bulk actions
  const toggleSelectMessage = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllMine = () => {
    const myMsgIds = messages
      .filter((m) => m.senderId === user?.id && !m.isDeleted)
      .map((m) => m.id);
    setSelectedIds(new Set(myMsgIds));
  };

  // Delete all selected messages
  const handleDeleteSelected = async () => {
    if (!activeConversation || !user || selectedIds.size === 0) return;
    const toDelete = Array.from(selectedIds).filter((id) => {
      const msg = messages.find((m) => m.id === id);
      return msg && msg.senderId === user.id && !msg.isDeleted;
    });

    if (toDelete.length === 0) {
      alert("You can only delete messages you sent.");
      return;
    }

    if (!window.confirm(`Are you sure you want to delete ${toDelete.length} message(s)?`)) return;

    try {
      // Optimistic local update
      setMessages((prev) =>
        prev.map((m) =>
          toDelete.includes(m.id)
            ? { ...m, isDeleted: true, content: "This message was deleted", fileUrl: undefined, fileName: undefined }
            : m
        )
      );

      // Socket emit
      socket?.emit("messages:delete_batch", {
        messageIds: toDelete,
        conversationId: activeConversation.id,
        userId: user.id,
      });

      // REST fallback
      await api.post("/chat/messages/delete-batch", {
        messageIds: toDelete,
        conversationId: activeConversation.id,
      });

      setSelectedIds(new Set());
      setIsSelectionMode(false);
    } catch (err) {
      console.error("Failed to delete selected messages:", err);
    }
  };

  // Save file locally to device
  const handleSaveFileLocally = async (fileUrl: string, fileName?: string) => {
    try {
      const name = fileName || fileUrl.split("/").pop() || "downloaded-file";
      const res = await fetch(fileUrl);
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("Error downloading file directly, opening in new tab:", err);
      window.open(fileUrl, "_blank");
    }
  };

  // Open image or video inside the website itself
  const handleOpenMedia = (url: string, type: "image" | "video", name?: string) => {
    setZoomLevel(1);
    setMediaPreviewModal({
      url,
      type,
      name: name || (type === "image" ? "Image" : "Video"),
    });
  };

  // Keyboard shortcut (Escape) to close media modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mediaPreviewModal) {
        setMediaPreviewModal(null);
        setZoomLevel(1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mediaPreviewModal]);

  // Handle file selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);

    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => setFilePreview(ev.target?.result as string);
      reader.readAsDataURL(file);
    } else {
      setFilePreview(null);
    }
  };

  // Start a new DM
  const startDM = async (targetUser: WorkspaceMember) => {
    try {
      const res = await api.get(`/chat/conversations/dm/${targetUser.id}`);
      const dmConv = { ...res.data, otherUser: targetUser };
      setActiveConversation(dmConv);
      setShowNewDM(false);
      setShowSidebar(false);
      await loadConversations();
    } catch (err) {
      console.error("Failed to start DM:", err);
    }
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();

    if (isToday) {
      return date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    }
    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getConversationName = (conv: Conversation) => {
    if (conv.type === "group") return conv.name || "Workspace Chat";
    return conv.otherUser?.name || conv.otherUser?.email || "Direct Message";
  };

  const getConversationAvatar = (conv: Conversation) => {
    if (conv.type === "group") return null;
    return conv.otherUser?.avatar;
  };

  const getConversationInitial = (conv: Conversation) => {
    const name = getConversationName(conv);
    return name.charAt(0).toUpperCase();
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-7.5rem)] max-w-7xl w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-200/40">
      {/* Sidebar: Conversations List */}
      <div
        className={`${
          showSidebar ? "flex" : "hidden md:flex"
        } w-full md:w-80 lg:w-84 xl:w-92 flex-shrink-0 flex-col border-r border-slate-200 bg-slate-50/60`}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-800">Messages</h2>
          </div>
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                isConnected
                  ? "bg-emerald-50 text-emerald-600"
                  : "bg-red-50 text-red-500"
              }`}
            >
              <Circle
                className={`h-1.5 w-1.5 fill-current`}
              />
              {isConnected ? "Live" : "Offline"}
            </div>
            <button
              onClick={() => setShowNewDM(!showNewDM)}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition"
              title="New Direct Message"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* New DM Member Picker */}
        {showNewDM && (
          <div className="border-b border-slate-200 bg-white p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Start a conversation
            </p>
            {members.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No other members in this workspace</p>
            ) : (
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {members.map((member) => {
                  const memberConv = conversations.find(
                    (c) => c.type === "dm" && c.participantIds.includes(member.id)
                  );
                  const unreadCount = memberConv
                    ? unreadConversationMap[memberConv.id] || (memberConv as any).unreadCount || 0
                    : 0;

                  return (
                    <button
                      key={member.id}
                      onClick={() => startDM(member)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left hover:bg-slate-50 transition"
                    >
                      <div className="relative">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-xs font-bold overflow-hidden">
                          {member.avatar ? (
                            <img src={member.avatar} alt="" className="h-full w-full object-cover" />
                          ) : (
                            (member.name || member.email).charAt(0).toUpperCase()
                          )}
                        </div>
                        {onlineUsers.includes(member.id) && (
                          <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-700 truncate">
                          {member.name || member.email}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">{member.role}</p>
                      </div>
                      {unreadCount > 0 && (
                        <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[9px] font-bold text-white shadow-sm ring-1 ring-white animate-pulse">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Conversations */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-4">
              <MessageCircle className="h-8 w-8 text-slate-300 mb-2" />
              <p className="text-xs text-slate-400 text-center">No conversations yet</p>
            </div>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => {
                  setActiveConversation(conv);
                  markConversationAsRead(conv.id);
                  setShowSidebar(false);
                }}
                className={`flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left transition hover:bg-white ${
                  activeConversation?.id === conv.id ? "bg-blue-50/80 border-l-2 border-l-blue-500" : ""
                }`}
              >
                <div className="relative flex-shrink-0">
                  {conv.type === "group" ? (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
                      <Hash className="h-4 w-4" />
                    </div>
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-sm font-bold overflow-hidden">
                      {getConversationAvatar(conv) ? (
                        <img
                          src={getConversationAvatar(conv)!}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getConversationInitial(conv)
                      )}
                    </div>
                  )}
                  {conv.type === "dm" && conv.otherUser && onlineUsers.includes(conv.otherUser.id) && (
                    <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-800 truncate">
                      {getConversationName(conv)}
                    </p>
                    <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
                      {((unreadConversationMap[conv.id] && unreadConversationMap[conv.id] > 0) || ((conv as any).unreadCount && (conv as any).unreadCount > 0)) && activeConversation?.id !== conv.id ? (
                        <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white shadow-sm ring-1 ring-white animate-pulse">
                          {unreadConversationMap[conv.id] || (conv as any).unreadCount}
                        </span>
                      ) : null}
                      {conv.messages[0] && (
                        <span className="text-[10px] text-slate-400">
                          {formatTime(conv.messages[0].createdAt)}
                        </span>
                      )}
                    </div>
                  </div>
                  {conv.messages[0] && (
                    <p className="text-[11px] text-slate-400 truncate mt-0.5 flex items-center">
                      {conv.messages[0].senderId === user?.id && !conv.messages[0].isDeleted && (
                        <span
                          className="inline-flex mr-1 shrink-0"
                          title={conv.messages[0].status === "read" ? "Read" : conv.messages[0].status === "delivered" ? "Delivered" : "Sent"}
                        >
                          {conv.messages[0].status === "read" ? (
                            <CheckCheck className="h-3 w-3 text-sky-500" />
                          ) : conv.messages[0].status === "delivered" ? (
                            <CheckCheck className="h-3 w-3 text-slate-400" />
                          ) : (
                            <Check className="h-3 w-3 text-slate-400" />
                          )}
                        </span>
                      )}
                      <span className="truncate">
                        {conv.messages[0].fileUrl ? "📎 Attachment" : conv.messages[0].content}
                      </span>
                    </p>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className={`${!showSidebar ? "flex" : "hidden md:flex"} flex-1 flex-col`}>
        {activeConversation ? (
          <>
            {/* Chat Header */}
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 sm:px-6 py-3 bg-white">
              <button
                onClick={handleLeaveChatroom}
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition"
                title="Back to conversations"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              {activeConversation.type === "group" ? (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex-shrink-0">
                  <Hash className="h-4 w-4" />
                </div>
              ) : (
                <div className="relative flex-shrink-0">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-sm font-bold overflow-hidden">
                    {getConversationAvatar(activeConversation) ? (
                      <img
                        src={getConversationAvatar(activeConversation)!}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      getConversationInitial(activeConversation)
                    )}
                  </div>
                  {activeConversation.otherUser &&
                    onlineUsers.includes(activeConversation.otherUser.id) && (
                      <div className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400" />
                    )}
                </div>
              )}

              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-slate-800 truncate">
                  {getConversationName(activeConversation)}
                </h3>
                {activeConversation.type === "group" && (
                  <p className="text-[10px] text-slate-400">
                    {onlineUsers.length} online
                  </p>
                )}
                {activeConversation.type === "dm" && activeConversation.otherUser && (
                  <p className="text-[10px] text-slate-400">
                    {onlineUsers.includes(activeConversation.otherUser.id) ? "Online" : "Offline"}
                  </p>
                )}
              </div>
            </div>

            {/* Bulk Selection Action Bar */}
            {isSelectionMode && (
              <div className="flex items-center justify-between border-b border-blue-200 bg-blue-50/90 px-4 sm:px-6 py-2.5 animate-fade-in shadow-inner">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-blue-900">
                    {selectedIds.size} message(s) selected
                  </span>
                  <button
                    onClick={handleSelectAllMine}
                    className="text-xs font-medium text-blue-700 hover:text-blue-900 underline"
                  >
                    Select All Mine
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleDeleteSelected}
                    disabled={selectedIds.size === 0}
                    className="flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-40 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Selected
                  </button>
                  <button
                    onClick={() => {
                      setIsSelectionMode(false);
                      setSelectedIds(new Set());
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 bg-[#f8fafc]">
              <div className="max-w-4xl xl:max-w-5xl mx-auto w-full space-y-1">
                {messagesLoading ? (
                  <div className="flex items-center justify-center h-64">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-64 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 mb-3">
                      <MessageCircle className="h-7 w-7 text-blue-400" />
                    </div>
                    <p className="text-sm font-semibold text-slate-600">No messages yet</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Send the first message to start the conversation
                    </p>
                  </div>
                ) : (
                  <>
                    {messages.map((msg, idx) => {
                      const isOwn = msg.senderId === user?.id;
                      const showAvatar =
                        idx === 0 || messages[idx - 1].senderId !== msg.senderId;
                      const isSelected = selectedIds.has(msg.id);

                      return (
                        <div
                          key={msg.id}
                          onContextMenu={(e) => handleContextMenu(e, msg)}
                          onClick={() => {
                            if (isSelectionMode) toggleSelectMessage(msg.id);
                          }}
                          className={`group relative flex items-start gap-2 ${
                            isOwn ? "flex-row-reverse" : "flex-row"
                          } ${showAvatar ? "mt-3" : "mt-0.5"} ${
                            isSelected ? "bg-blue-50/70 rounded-2xl p-1 -mx-1" : ""
                          } transition-colors duration-150`}
                        >
                          {/* Selection Checkbox */}
                          {isSelectionMode && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelectMessage(msg.id);
                              }}
                              className="mt-2 text-blue-600 transition hover:scale-105 shrink-0"
                            >
                              {isSelected ? (
                                <CheckSquare className="h-4 w-4" />
                              ) : (
                                <Square className="h-4 w-4 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          )}

                          {/* Avatar Column - Only rendered on incoming (left) messages */}
                          {!isOwn && (
                            <div className="w-8 flex-shrink-0">
                              {showAvatar && (
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold overflow-hidden shadow-sm">
                                  {msg.senderAvatar ? (
                                    <img
                                      src={msg.senderAvatar}
                                      alt=""
                                      className="h-full w-full object-cover"
                                      referrerPolicy="no-referrer"
                                    />
                                  ) : (
                                    msg.senderName.charAt(0).toUpperCase()
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Message Bubble Container with responsive width and strict left/right alignment */}
                          <div
                            className={`flex flex-col max-w-[85%] sm:max-w-[75%] md:max-w-[70%] lg:max-w-[65%] xl:max-w-[60%] ${
                              isOwn ? "items-end" : "items-start"
                            }`}
                          >
                            {showAvatar && (
                              <div
                                className={`flex items-center gap-2 mb-1 px-1 ${
                                  isOwn ? "flex-row-reverse" : ""
                                }`}
                              >
                                <span className="text-[10px] font-bold text-slate-500">
                                  {isOwn ? "You" : msg.senderName}
                                </span>
                                <span className="text-[9px] text-slate-400">
                                  {formatTime(msg.createdAt)}
                                </span>
                              </div>
                            )}

                            <div
                              className={`rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed shadow-sm transition ${
                                msg.isDeleted
                                  ? "bg-slate-50 text-slate-400 border border-slate-200/70 italic rounded-md"
                                  : isOwn
                                  ? "bg-blue-600 text-white rounded-tr-xs"
                                  : "bg-white text-slate-700 border border-slate-100/90 rounded-tl-xs"
                              }`}
                            >
                              {/* Deleted message indicator */}
                              {msg.isDeleted ? (
                                <div className="flex items-center gap-1.5 text-xs text-slate-400 py-0.5">
                                  <Ban className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                  <span>This message was deleted</span>
                                </div>
                              ) : (
                                <>
                                  {/* Replied-to Quote Preview */}
                                  {msg.replyToContent && (
                                    <div
                                      className={`mb-2 flex items-start gap-1.5 rounded-xl px-2.5 py-1.5 text-xs ${
                                        isOwn
                                          ? "bg-blue-700/60 text-blue-100 border-l-2 border-blue-300"
                                          : "bg-slate-100/80 text-slate-600 border-l-2 border-blue-500"
                                      }`}
                                    >
                                      <CornerDownRight className="h-3.5 w-3.5 mt-0.5 shrink-0 opacity-70" />
                                      <div className="min-w-0">
                                        <span className="font-bold block text-[10px] opacity-90 truncate">
                                          {msg.replyToSenderName || "Replying"}
                                        </span>
                                        <span className="truncate block opacity-80 text-[11px] line-clamp-1">
                                          {msg.replyToContent}
                                        </span>
                                      </div>
                                    </div>
                                  )}

                                  {/* File attachment with direct Save / Download option */}
                                  {msg.fileUrl && (
                                    <div className="mb-1.5">
                                      {msg.fileType === "image" || /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(msg.fileName || msg.fileUrl || "") ? (
                                        <div
                                          className="relative group/media overflow-hidden rounded-xl cursor-pointer"
                                          onClick={() => handleOpenMedia(msg.fileUrl!, "image", msg.fileName)}
                                          title="Click to open inside website"
                                        >
                                          <img
                                            src={msg.fileUrl}
                                            alt={msg.fileName || "Image"}
                                            className="max-w-full max-h-56 rounded-xl object-cover hover:brightness-95 transition"
                                          />
                                          {/* Click to open overlay */}
                                          <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 group-hover/media:opacity-100 transition-opacity">
                                            <span className="flex items-center gap-1.5 rounded-lg bg-black/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm shadow-md">
                                              <Maximize2 className="h-3.5 w-3.5" />
                                              Open Preview
                                            </span>
                                          </div>
                                          <div className="absolute top-2 right-2 flex items-center gap-1.5 z-10">
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleOpenMedia(msg.fileUrl!, "image", msg.fileName);
                                              }}
                                              className="flex items-center gap-1 rounded-lg bg-black/60 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-sm opacity-90 hover:bg-black/85 transition shadow-sm"
                                              title="Open inside website"
                                            >
                                              <Eye className="h-3 w-3" />
                                              Open
                                            </button>
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleSaveFileLocally(msg.fileUrl!, msg.fileName || "image.png");
                                              }}
                                              className="flex items-center gap-1 rounded-lg bg-black/60 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-sm opacity-90 hover:bg-black/85 transition shadow-sm"
                                              title="Save to local device"
                                            >
                                              <Download className="h-3 w-3" />
                                              Save
                                            </button>
                                          </div>
                                        </div>
                                      ) : msg.fileType === "video" || /\.(mp4|webm|mov|mkv|avi)$/i.test(msg.fileName || msg.fileUrl || "") ? (
                                        <div className="relative overflow-hidden rounded-xl bg-black/10 p-1.5">
                                          <video
                                            src={msg.fileUrl}
                                            controls
                                            className="max-w-full max-h-60 rounded-lg shadow-sm"
                                          />
                                          <div className="mt-1 flex items-center justify-between gap-2 px-1">
                                            <span className="text-[11px] truncate opacity-90 font-medium">
                                              {msg.fileName || "video.mp4"}
                                            </span>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleOpenMedia(msg.fileUrl!, "video", msg.fileName || "video.mp4");
                                                }}
                                                className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold transition ${
                                                  isOwn
                                                    ? "bg-blue-400/50 hover:bg-blue-400/70 text-white"
                                                    : "bg-blue-100 hover:bg-blue-200 text-blue-800"
                                                }`}
                                                title="Open video inside website"
                                              >
                                                <Maximize2 className="h-3 w-3" />
                                                Open in Web
                                              </button>
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleSaveFileLocally(msg.fileUrl!, msg.fileName || "video.mp4");
                                                }}
                                                className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold shrink-0 transition ${
                                                  isOwn
                                                    ? "bg-blue-400/50 hover:bg-blue-400/70 text-white"
                                                    : "bg-slate-200 hover:bg-slate-300 text-slate-700"
                                                }`}
                                                title="Save to local device"
                                              >
                                                <Download className="h-3 w-3" />
                                                Save
                                              </button>
                                            </div>
                                          </div>
                                        </div>
                                      ) : msg.fileType === "audio" ? (
                                        <div
                                          className={`rounded-xl p-2.5 ${
                                            isOwn ? "bg-blue-500/30 text-white" : "bg-slate-50 text-slate-700"
                                          }`}
                                        >
                                          <div className="flex items-center justify-between gap-2 mb-1.5">
                                            <div className="flex items-center gap-1.5 truncate min-w-0">
                                              <Music className="h-4 w-4 shrink-0" />
                                              <span className="text-xs font-medium truncate">
                                                {msg.fileName || "audio.mp3"}
                                              </span>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleSaveFileLocally(msg.fileUrl!, msg.fileName || "audio.mp3");
                                              }}
                                              className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold shrink-0 transition ${
                                                isOwn
                                                  ? "bg-blue-400/50 hover:bg-blue-400/70 text-white"
                                                  : "bg-slate-200 hover:bg-slate-300 text-slate-700"
                                              }`}
                                              title="Save to local device"
                                            >
                                              <Download className="h-3 w-3" />
                                              Save
                                            </button>
                                          </div>
                                          <audio src={msg.fileUrl} controls className="w-full h-8" />
                                        </div>
                                      ) : (
                                        <div
                                          className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs ${
                                            isOwn ? "bg-blue-500/30 text-white" : "bg-slate-50 text-slate-700"
                                          } transition`}
                                        >
                                          <div className="flex items-center gap-2.5 truncate min-w-0">
                                            <div
                                              className={`flex h-8 w-8 items-center justify-center rounded-lg shrink-0 font-bold text-[10px] uppercase shadow-xs ${
                                                isOwn
                                                  ? "bg-blue-400/40 text-white"
                                                  : "bg-blue-100 text-blue-700"
                                              }`}
                                            >
                                              {(msg.fileName?.split(".").pop() || "FILE").slice(0, 4)}
                                            </div>
                                            <div className="truncate">
                                              <span className="truncate font-medium block">
                                                {msg.fileName || "Download file"}
                                              </span>
                                              <span className="text-[10px] block opacity-75">
                                                {(msg.fileName?.split(".").pop() || "FILE").toUpperCase()} File
                                              </span>
                                            </div>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleSaveFileLocally(msg.fileUrl!, msg.fileName);
                                            }}
                                            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold shrink-0 transition ${
                                              isOwn
                                                ? "bg-blue-400/50 hover:bg-blue-400/70 text-white"
                                                : "bg-slate-200 hover:bg-slate-300 text-slate-700"
                                            }`}
                                            title="Save to local device"
                                          >
                                            <Download className="h-3 w-3" />
                                            Save
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {/* Test result automated message special card */}
                                  {msg.content?.startsWith("🧪") ? (
                                    <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 to-teal-50/60 p-3 shadow-sm text-slate-800">
                                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 mb-1">
                                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-600 text-white text-[10px] shadow-sm">
                                          🧪
                                        </span>
                                        Lab Automation Announcement
                                      </div>
                                      <div className="whitespace-pre-line text-xs leading-relaxed text-slate-700 font-sans">
                                        {msg.content.replace("🧪 ", "")}
                                      </div>
                                    </div>
                                  ) : (
                                    msg.content && <span>{msg.content}</span>
                                  )}

                                  {/* Bottom Time and Sent/Delivered/Read Checkmarks */}
                                  <div
                                    className={`flex items-center gap-1 mt-1 text-[9px] ${
                                      isOwn ? "justify-end text-blue-100" : "justify-end text-slate-400"
                                    }`}
                                  >
                                    <span>{formatTime(msg.createdAt)}</span>
                                    {isOwn && !msg.isDeleted && (
                                      <span
                                        className="inline-flex items-center ml-0.5"
                                        title={msg.status === "read" ? "Read" : msg.status === "delivered" ? "Delivered" : "Sent"}
                                      >
                                        {msg.status === "read" ? (
                                          <CheckCheck className="h-3.5 w-3.5 text-[#38bdf8] drop-shadow-[0_0_4px_rgba(56,189,248,0.95)] stroke-[2.8]" />
                                        ) : msg.status === "delivered" ? (
                                          <CheckCheck className="h-3.5 w-3.5 text-white/70 stroke-[2]" />
                                        ) : (
                                          <Check className="h-3.5 w-3.5 text-white/50 stroke-[2]" />
                                        )}
                                      </span>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Hover Action Bar: Reply & Delete (Inwardly aligned beside the bubble) */}
                          {!msg.isDeleted && (
                            <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 self-center transition-opacity duration-150 shrink-0 px-0.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReplyingTo(msg);
                                  inputRef.current?.focus();
                                }}
                                className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-200/60 transition"
                                title="Reply to message"
                              >
                                <Reply className="h-3.5 w-3.5" />
                              </button>
                              {isOwn && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteMessage(msg.id);
                                  }}
                                  className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                                  title="Delete message"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {/* Typing indicator */}
                    {typingUser && (
                      <div className="flex items-center gap-2 mt-2 ml-10">
                        <div className="flex gap-1 bg-white border border-slate-100 rounded-2xl px-3.5 py-2 shadow-sm">
                          <div className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                          <div className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                          <div className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                        </div>
                        <span className="text-[10px] text-slate-400">{typingUser} is typing...</span>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </>
                )}
              </div>
            </div>

            {/* File Preview */}
            {selectedFile && (
              <div className="border-t border-slate-200 bg-slate-50 px-4 sm:px-6 py-2">
                <div className="max-w-4xl xl:max-w-5xl mx-auto flex items-center gap-3">
                  {filePreview ? (
                    <div
                      className="relative group cursor-pointer"
                      onClick={() => handleOpenMedia(filePreview, "image", selectedFile.name)}
                      title="Click to preview inside website"
                    >
                      <img src={filePreview} alt="" className="h-12 w-12 rounded-lg object-cover shadow-sm group-hover:opacity-85 transition" />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 rounded-lg transition-opacity">
                        <Eye className="h-4 w-4 text-white" />
                      </div>
                    </div>
                  ) : selectedFile.type.startsWith("video/") ? (
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700 font-bold text-xs cursor-pointer shadow-xs hover:bg-indigo-200 transition"
                      onClick={() => {
                        const vidUrl = URL.createObjectURL(selectedFile);
                        handleOpenMedia(vidUrl, "video", selectedFile.name);
                      }}
                      title="Click to preview video inside website"
                    >
                      <Eye className="h-5 w-5" />
                    </div>
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100 text-blue-700 font-bold text-xs uppercase shadow-xs">
                      {selectedFile.name.split(".").pop()?.slice(0, 4) || "FILE"}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-700 truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {(selectedFile.size / 1024).toFixed(1)} KB &bull; All file types supported
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedFile(null);
                      setFilePreview(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-slate-200 transition"
                  >
                    <X className="h-3.5 w-3.5 text-slate-500" />
                  </button>
                </div>
              </div>
            )}

            {/* Replying Banner */}
            {replyingTo && (
              <div className="border-t border-slate-200 bg-blue-50/80 px-4 sm:px-6 py-2 text-xs animate-fade-in">
                <div className="max-w-4xl xl:max-w-5xl mx-auto flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <Reply className="h-4 w-4 text-blue-600 shrink-0" />
                    <span className="text-slate-500">
                      Replying to <strong className="text-slate-800">{replyingTo.senderName}</strong>:
                    </span>
                    <span className="text-slate-600 truncate max-w-xs italic font-sans">
                      {replyingTo.content || "Attachment"}
                    </span>
                  </div>
                  <button
                    onClick={() => setReplyingTo(null)}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/50 transition"
                    title="Cancel reply"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Message Input */}
            <div className="border-t border-slate-200 bg-white px-4 sm:px-6 py-3">
              <div className="max-w-4xl xl:max-w-5xl mx-auto flex items-end gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                  title="Attach any file"
                >
                  <Paperclip className="h-4 w-4" />
                </button>

                <input
                  ref={inputRef}
                  type="text"
                  value={newMessage}
                  onChange={(e) => {
                    setNewMessage(e.target.value);
                    handleTyping();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder={replyingTo ? `Reply to ${replyingTo.senderName}...` : "Type a message..."}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-700 outline-none transition focus:border-blue-300 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />

                <button
                  onClick={sendMessage}
                  disabled={(!newMessage.trim() && !selectedFile) || isSending}
                  className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        ) : (
          /* Empty State */
          <div className="flex flex-1 flex-col items-center justify-center px-8">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-blue-50 to-indigo-50 mb-4">
              <MessageCircle className="h-9 w-9 text-blue-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-700 mb-1">Welcome to Chat</h3>
            <p className="text-sm text-slate-400 text-center max-w-xs">
              Select a conversation from the sidebar or start a new direct message with a teammate.
            </p>
          </div>
        )}
      </div>

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          style={{ top: `${contextMenu.y}px`, left: `${contextMenu.x}px` }}
          className="fixed z-[9999] w-52 overflow-hidden rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-2xl shadow-slate-900/15 backdrop-blur-md animate-fade-in"
        >
          {!contextMenu.message.isDeleted && (
            <button
              onClick={() => {
                setReplyingTo(contextMenu.message);
                setContextMenu(null);
                inputRef.current?.focus();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition"
            >
              <Reply className="h-3.5 w-3.5 text-blue-600" />
              Reply
            </button>
          )}

          {contextMenu.message.content && !contextMenu.message.isDeleted && (
            <button
              onClick={() => {
                navigator.clipboard.writeText(contextMenu.message.content || "");
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <Copy className="h-3.5 w-3.5 text-slate-500" />
              Copy Text
            </button>
          )}

          <button
            onClick={() => {
              setIsSelectionMode(true);
              setSelectedIds(new Set([contextMenu.message.id]));
              setContextMenu(null);
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <CheckSquare className="h-3.5 w-3.5 text-blue-600" />
            Select Message
          </button>

          {contextMenu.message.fileUrl && !contextMenu.message.isDeleted && (
            <>
              {(contextMenu.message.fileType === "image" ||
                contextMenu.message.fileType === "video" ||
                /\.(png|jpe?g|gif|webp|svg|bmp|mp4|webm|mov|mkv|avi)$/i.test(
                  contextMenu.message.fileName || contextMenu.message.fileUrl || ""
                )) && (
                <button
                  onClick={() => {
                    const isVid =
                      contextMenu.message.fileType === "video" ||
                      /\.(mp4|webm|mov|mkv|avi)$/i.test(
                        contextMenu.message.fileName || contextMenu.message.fileUrl || ""
                      );
                    handleOpenMedia(
                      contextMenu.message.fileUrl!,
                      isVid ? "video" : "image",
                      contextMenu.message.fileName
                    );
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-blue-700 hover:bg-blue-50 transition"
                >
                  <Eye className="h-3.5 w-3.5 text-blue-600" />
                  Open inside Website
                </button>
              )}
              <button
                onClick={() => {
                  handleSaveFileLocally(contextMenu.message.fileUrl!, contextMenu.message.fileName);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition"
              >
                <Download className="h-3.5 w-3.5 text-emerald-600" />
                Save File Locally
              </button>
            </>
          )}

          {contextMenu.message.senderId === user?.id && !contextMenu.message.isDeleted && (
            <>
              <div className="h-px bg-slate-100 my-1" />
              <button
                onClick={() => {
                  const id = contextMenu.message.id;
                  setContextMenu(null);
                  handleDeleteMessage(id);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50 transition"
              >
                <Trash2 className="h-3.5 w-3.5 text-red-500" />
                Delete Message
              </button>
            </>
          )}
        </div>
      )}

      {/* In-Website Media Lightbox Modal */}
      {mediaPreviewModal && (
        <div
          className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-black/90 backdrop-blur-md animate-fade-in p-4 sm:p-6"
          onClick={() => {
            setMediaPreviewModal(null);
            setZoomLevel(1);
          }}
        >
          {/* Top Bar Header */}
          <div
            className="absolute top-0 inset-x-0 flex items-center justify-between px-6 py-4 bg-gradient-to-b from-black/80 to-transparent z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-white truncate max-w-md">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white font-bold text-xs uppercase backdrop-blur-sm">
                {mediaPreviewModal.type === "image" ? "IMG" : "VID"}
              </span>
              <div className="truncate">
                <p className="text-sm font-semibold truncate text-white">
                  {mediaPreviewModal.name}
                </p>
                <p className="text-[11px] text-white/60">
                  Previewing inside website
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {mediaPreviewModal.type === "image" && (
                <div className="flex items-center gap-1 bg-white/10 rounded-xl p-1 backdrop-blur-sm mr-2 text-white">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((prev) => Math.max(0.5, prev - 0.25))}
                    className="p-1.5 hover:bg-white/20 rounded-lg transition"
                    title="Zoom out"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </button>
                  <span className="text-xs font-semibold px-1 min-w-[3rem] text-center">
                    {Math.round(zoomLevel * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((prev) => Math.min(3, prev + 0.25))}
                    className="p-1.5 hover:bg-white/20 rounded-lg transition"
                    title="Zoom in"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => handleSaveFileLocally(mediaPreviewModal.url, mediaPreviewModal.name)}
                className="flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm transition"
                title="Save file to local device"
              >
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Save</span>
              </button>

              <button
                type="button"
                onClick={() => window.open(mediaPreviewModal.url, "_blank")}
                className="flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm transition"
                title="Open in new browser tab"
              >
                <ExternalLink className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setMediaPreviewModal(null);
                  setZoomLevel(1);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-red-500 hover:text-white transition shadow-sm ml-1"
                title="Close (Esc)"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Media Content */}
          <div
            className="relative max-w-5xl max-h-[82vh] w-full flex items-center justify-center overflow-auto p-2"
            onClick={(e) => e.stopPropagation()}
          >
            {mediaPreviewModal.type === "image" ? (
              <img
                src={mediaPreviewModal.url}
                alt={mediaPreviewModal.name}
                style={{ transform: `scale(${zoomLevel})`, transition: "transform 0.15s ease-out" }}
                className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl select-none"
              />
            ) : (
              <video
                src={mediaPreviewModal.url}
                controls
                autoPlay
                className="max-w-full max-h-[80vh] rounded-xl shadow-2xl bg-black"
              />
            )}
          </div>

          {/* Bottom Hint */}
          <p className="absolute bottom-3 text-center text-xs text-white/50 pointer-events-none">
            Click outside or press Esc to close
          </p>
        </div>
      )}
    </div>
  );
};
