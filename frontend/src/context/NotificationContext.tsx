import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useSocket } from "./SocketContext";
import { useAuth } from "./AuthContext";
import { api } from "../hooks/useApi";

export interface NotificationItem {
  id: string;
  projectId?: string;
  userId?: string;
  title: string;
  message: string;
  type: "test_completed" | "message" | "info" | "system";
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface ToastItem {
  id: string;
  type: "message" | "test_completed" | "info";
  title: string;
  message: string;
  avatar?: string;
  link?: string;
  conversationId?: string;
  createdAt: number;
}

interface NotificationContextType {
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  unreadChatCount: number;
  unreadConversationMap: Record<string, number>;
  toasts: ToastItem[];
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  dismissToast: (id: string) => void;
  markConversationAsRead: (conversationId: string) => void;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
  fetchNotifications: () => Promise<void>;
  fetchUnreadChatCounts: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: [],
  unreadNotificationCount: 0,
  unreadChatCount: 0,
  unreadConversationMap: {},
  toasts: [],
  activeConversationId: null,
  setActiveConversationId: () => {},
  dismissToast: () => {},
  markConversationAsRead: () => {},
  markNotificationAsRead: async () => {},
  markAllNotificationsAsRead: async () => {},
  fetchNotifications: async () => {},
  fetchUnreadChatCounts: async () => {},
});

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [unreadConversationMap, setUnreadConversationMap] = useState<Record<string, number>>({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  // Total unread chat messages
  const unreadChatCount = Object.values(unreadConversationMap).reduce((acc, curr) => acc + curr, 0);

  // Fetch notifications from server
  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get("/notifications");
      setNotifications(res.data.notifications || []);
      setUnreadNotificationCount(res.data.unreadCount || 0);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    }
  }, [user]);

  // Fetch initial unread chat counts for conversations
  const fetchUnreadChatCounts = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get("/chat/conversations");
      if (Array.isArray(res.data)) {
        const map: Record<string, number> = {};
        res.data.forEach((c: any) => {
          if (c.id && typeof c.unreadCount === "number" && c.unreadCount > 0) {
            map[c.id] = c.unreadCount;
          }
        });
        setUnreadConversationMap(map);
      }
    } catch (err) {
      console.error("Failed to fetch unread chat counts:", err);
    }
  }, [user]);

  useEffect(() => {
    fetchNotifications();
    fetchUnreadChatCounts();
  }, [fetchNotifications, fetchUnreadChatCounts]);

  // Join project socket room on connect / active project change
  useEffect(() => {
    if (!socket || !isConnected) return;
    const projectId = localStorage.getItem("agricks_project_id");
    if (projectId) {
      socket.emit("project:join", projectId);
    }
  }, [socket, isConnected]);

  // Dismiss a toast
  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Mark a conversation as read (clears its unread counter & dot)
  const markConversationAsRead = useCallback((conversationId: string) => {
    setUnreadConversationMap((prev) => {
      if (!prev[conversationId]) return prev;
      const updated = { ...prev };
      delete updated[conversationId];
      return updated;
    });
  }, []);

  // Mark a single notification as read
  const markNotificationAsRead = useCallback(async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadNotificationCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  }, []);

  // Mark all notifications as read
  const markAllNotificationsAsRead = useCallback(async () => {
    try {
      await api.post("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotificationCount(0);
    } catch (err) {
      console.error("Failed to mark all notifications as read:", err);
    }
  }, []);

  // Socket event listeners for real-time notifications & messages
  useEffect(() => {
    if (!socket) return;

    // 1. Listen for new incoming messages across the app
    const handleMessageNotify = (data: {
      message: any;
      conversationId: string;
      conversationType: string;
      conversationName: string;
    }) => {
      const msg = data.message;
      // Do not notify if the current user sent it
      if (msg.senderId === user?.id) return;

      // Check if user is currently looking at this active conversation
      const isCurrentlyViewing = activeConversationId === data.conversationId;

      if (!isCurrentlyViewing) {
        // Increment conversation unread count
        setUnreadConversationMap((prev) => ({
          ...prev,
          [data.conversationId]: (prev[data.conversationId] || 0) + 1,
        }));

        // Trigger toast popup
        const toastId = `msg-${Date.now()}-${Math.random()}`;
        const newToast: ToastItem = {
          id: toastId,
          type: "message",
          title: msg.senderName || "New Message",
          message: msg.content || (msg.fileType ? `Sent an attachment (${msg.fileName || "file"})` : "New message"),
          avatar: msg.senderAvatar,
          link: "/chat",
          conversationId: data.conversationId,
          createdAt: Date.now(),
        };

        setToasts((prev) => [newToast, ...prev.slice(0, 4)]);

        // Auto-dismiss after 5 seconds
        setTimeout(() => {
          dismissToast(toastId);
        }, 5000);
      }
    };

    // 2. Listen for real-time test completion alerts & system notifications
    const handleNewNotification = (notification: NotificationItem) => {
      // Prepend to notifications list
      setNotifications((prev) => [notification, ...prev]);
      setUnreadNotificationCount((prev) => prev + 1);

      // Trigger toast popup
      const toastId = `notif-${Date.now()}-${Math.random()}`;
      const newToast: ToastItem = {
        id: toastId,
        type: notification.type === "test_completed" ? "test_completed" : "info",
        title: notification.title,
        message: notification.message,
        link: notification.link || "/bricks",
        createdAt: Date.now(),
      };

      setToasts((prev) => [newToast, ...prev.slice(0, 4)]);

      // Auto-dismiss after 6 seconds
      setTimeout(() => {
        dismissToast(toastId);
      }, 6000);
    };

    socket.on("message:notify", handleMessageNotify);
    socket.on("notification:new", handleNewNotification);

    return () => {
      socket.off("message:notify", handleMessageNotify);
      socket.off("notification:new", handleNewNotification);
    };
  }, [socket, user, activeConversationId, dismissToast]);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadNotificationCount,
        unreadChatCount,
        unreadConversationMap,
        toasts,
        activeConversationId,
        setActiveConversationId,
        dismissToast,
        markConversationAsRead,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        fetchNotifications,
        fetchUnreadChatCounts,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);
