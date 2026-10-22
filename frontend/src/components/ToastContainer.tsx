import React from "react";
import { useNavigate } from "react-router-dom";
import { useNotifications, type ToastItem } from "../context/NotificationContext";
import { MessageSquare, Beaker, CheckCircle2, X } from "lucide-react";

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast, markConversationAsRead } = useNotifications();
  const navigate = useNavigate();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-20 right-4 sm:right-6 z-[9999] flex flex-col gap-3 w-full max-w-sm pointer-events-none">
      {toasts.map((toast) => (
        <ToastCard
          key={toast.id}
          toast={toast}
          onDismiss={() => dismissToast(toast.id)}
          onNavigate={() => {
            dismissToast(toast.id);
            if (toast.conversationId) {
              markConversationAsRead(toast.conversationId);
            }
            if (toast.link) {
              navigate(toast.link);
            }
          }}
        />
      ))}
    </div>
  );
};

interface ToastCardProps {
  toast: ToastItem;
  onDismiss: () => void;
  onNavigate: () => void;
}

const ToastCard: React.FC<ToastCardProps> = ({ toast, onDismiss, onNavigate }) => {
  const isMessage = toast.type === "message";
  const isTest = toast.type === "test_completed";

  return (
    <div
      onClick={onNavigate}
      className="pointer-events-auto group relative flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-2xl shadow-slate-900/10 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-slate-900/15 animate-in slide-in-from-top-3 fade-in"
    >
      {/* Icon or Avatar */}
      <div className="relative shrink-0">
        {isMessage ? (
          toast.avatar ? (
            <img
              src={toast.avatar}
              alt=""
              className="h-10 w-10 rounded-full object-cover border border-slate-200"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-bold border border-blue-200 text-sm">
              {toast.title.charAt(0).toUpperCase()}
            </div>
          )
        ) : isTest ? (
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-white shadow-md shadow-emerald-500/20">
            <Beaker className="h-5 w-5" />
          </div>
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-500/20">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        )}

        {isMessage && (
          <div className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-white border-2 border-white">
            <MessageSquare className="h-2.5 w-2.5" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 pr-4">
        <div className="flex items-center gap-1.5">
          {isTest && (
            <span className="inline-block rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
              Test Completed
            </span>
          )}
          {isMessage && (
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Chat
            </span>
          )}
        </div>
        <div className="font-semibold text-xs text-slate-800 truncate mt-0.5">
          {toast.title}
        </div>
        <p className="text-xs text-slate-600 line-clamp-2 mt-0.5 leading-relaxed">
          {toast.message}
        </p>
      </div>

      {/* Close button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
        className="shrink-0 p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
