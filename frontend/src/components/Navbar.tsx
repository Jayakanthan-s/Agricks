import React, { useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { api } from "../hooks/useApi";
import {
  LayoutDashboard,
  Layers,
  CalendarPlus,
  Grid3X3,
  FileBarChart,
  LogOut,
  User,
  Activity,
  Search,
  Beaker,
  Database,
  CalendarDays,
  Briefcase,
  MessageSquare,
  Bell,
  Check,
} from "lucide-react";
import { useNotifications } from "../context/NotificationContext";

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const {
    notifications,
    unreadNotificationCount,
    unreadChatCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
  } = useNotifications();

  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showNotificationDropdown, setShowNotificationDropdown] = useState(false);
  const profileRef = React.useRef<HTMLDivElement>(null);
  const notifRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileDropdown(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotificationDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);

  const startDate = searchParams.get("start") || "";
  const endDate = searchParams.get("end") || "";

  const [localStart, setLocalStart] = useState("");
  const [localEnd, setLocalEnd] = useState("");

  const datePickerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (startDate) setLocalStart(startDate);
    if (endDate) setLocalEnd(endDate);
  }, [startDate, endDate]);

  React.useEffect(() => {
    if (location.pathname === "/" && (!searchParams.get("start") || !searchParams.get("end"))) {
      const startD = new Date();
      startD.setDate(1);
      const startStr = startD.toISOString().split("T")[0];
      const endStr = new Date().toISOString().split("T")[0];

      setSearchParams((params) => {
        if (!params.get("start")) params.set("start", startStr);
        if (!params.get("end")) params.set("end", endStr);
        return params;
      });
    }
  }, [location.pathname, searchParams, setSearchParams]);

  React.useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target as Node)) {
        setShowDatePicker(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const { data: materials = [] } = useQuery<any[]>({
    queryKey: ["materials"],
    queryFn: () => api.get("/materials").then((res) => res.data),
    enabled: !!user,
  });

  const { data: batches = [] } = useQuery<any[]>({
    queryKey: ["batches"],
    queryFn: () => api.get("/batches").then((res) => res.data),
    enabled: !!user,
  });

  const { data: bricks = [] } = useQuery<any[]>({
    queryKey: ["bricks"],
    queryFn: () => api.get("/bricks").then((res) => res.data),
    enabled: !!user,
  });

  interface SearchResult {
    type: "batch" | "brick" | "material";
    label: string;
    link: string;
  }

  const filteredResults = useMemo<SearchResult[]>(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    const results: SearchResult[] = [];
    batches.forEach((batch: any) => {
      if (batch.batch_name?.toLowerCase().includes(q) || batch.batch_code?.toLowerCase().includes(q)) {
        results.push({ type: "batch", label: `${batch.batch_name} (${batch.batch_code})`, link: "/batches" });
      }
    });
    bricks.forEach((brick: any) => {
      if (brick.brick_name?.toLowerCase().includes(q)) {
        results.push({ type: "brick", label: brick.brick_name, link: `/bricks/${brick.id}` });
      }
    });
    materials.forEach((material: any) => {
      if (material.name?.toLowerCase().includes(q)) {
        results.push({ type: "material", label: material.name, link: "/materials" });
      }
    });
    return results.slice(0, 6);
  }, [searchQuery, batches, bricks, materials]);

  const dateRangeLabel = useMemo(() => {
    if (!startDate || !endDate) return "Select Dates";
    return `${new Date(startDate).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })} - ${new Date(endDate).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })}`;
  }, [startDate, endDate]);

  const isActive = (path: string) => location.pathname === path;

  const linkClass = (path: string) =>
    `flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-medium transition-all duration-200 ${isActive(path)
      ? "border border-blue-100 bg-blue-50 text-blue-700 shadow-sm"
      : "border border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-800"
    }`;

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center gap-2 select-none mr-4 md:mr-8">
            <img
              src="/logo.png"
              alt="Logo"
              className="h-10 w-auto object-contain"
              onError={(e) => {
                e.currentTarget.style.display = "none";
                const fallback = document.getElementById("brand-fallback-text");
                if (fallback) fallback.style.display = "inline";
              }}
            />
            <span id="brand-fallback-text" className="text-xl font-bold tracking-tight text-slate-950 font-sans" style={{ display: "none" }}>
              Console
            </span>
          </Link>

          <div className="hidden items-center gap-1 rounded-full border border-slate-200 bg-slate-50/80 p-1 md:flex">
            <Link to="/" className={linkClass("/")}>
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </Link>
            <Link to="/batches" className={linkClass("/batches")}>
              <Activity className="h-4 w-4" />
              Batches
            </Link>
            <Link to="/materials" className={linkClass("/materials")}>
              <Layers className="h-4 w-4" />
              Materials
            </Link>
            <Link to="/casting" className={linkClass("/casting")}>
              <CalendarPlus className="h-4 w-4" />
              Casting
            </Link>
            <Link to="/bricks" className={linkClass("/bricks")}>
              <Grid3X3 className="h-4 w-4" />
              Bricks
            </Link>
            <Link to="/reports" className={linkClass("/reports")}>
              <FileBarChart className="h-4 w-4" />
              Reports
            </Link>
            <Link to="/workspaces" className={linkClass("/workspaces")}>
              <Briefcase className="h-4 w-4" />
              Workspaces
            </Link>
            <Link to="/chat" className={linkClass("/chat")}>
              <div className="relative flex items-center">
                <MessageSquare className="h-4 w-4" />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[9px] font-bold text-white shadow-sm ring-2 ring-white animate-pulse">
                    {unreadChatCount > 9 ? "9+" : unreadChatCount}
                  </span>
                )}
              </div>
              Chat
            </Link>
          </div>

          {/* Global Search & Date Selector */}
          {user && (
            <div className="hidden items-center gap-3 lg:flex flex-1 max-w-xl xl:max-w-2xl justify-end mx-4">
              {/* Search Bar */}
              <div className="relative w-full max-w-[420px] xl:max-w-[500px]">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-10 w-full rounded-full border border-slate-200 bg-slate-50 pl-10 pr-4 text-xs md:text-sm text-slate-600 outline-none transition focus:border-blue-300 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
                {searchQuery.trim() && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-[0_16px_36px_rgba(15,23,42,0.1)]">
                    {filteredResults.length > 0 ? (
                      filteredResults.map((result, index) => (
                        <Link
                          key={`${result.type}-${index}`}
                          to={result.link}
                          onClick={() => setSearchQuery("")}
                          className="flex items-center gap-2 border-b border-slate-100 px-3 py-2 text-xs text-slate-700 transition hover:bg-slate-50 last:border-b-0"
                        >
                          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-slate-100 text-slate-500 shrink-0">
                            {result.type === "batch" && <Database className="h-3.5 w-3.5" />}
                            {result.type === "brick" && <Beaker className="h-3.5 w-3.5" />}
                            {result.type === "material" && <Layers className="h-3.5 w-3.5" />}
                          </div>
                          <span className="truncate text-left flex-1">{result.label}</span>
                        </Link>
                      ))
                    ) : (
                      <div className="px-3 py-3 text-xs text-slate-500">No matches.</div>
                    )}
                  </div>
                )}
              </div>

              {/* Date Picker (only shown when location is dashboard / "/") */}
              {location.pathname === "/" && (
                <div ref={datePickerRef} className="relative">
                  <button
                    onClick={() => setShowDatePicker(!showDatePicker)}
                    className="flex h-9 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-650 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <CalendarDays className="mr-1.5 h-3.5 w-3.5 text-slate-400 font-normal" />
                    <span className="truncate max-w-[150px]">{dateRangeLabel}</span>
                  </button>
                  {showDatePicker && (
                    <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-200/60 animate-fade-in">
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-500 mb-1">Start Date</label>
                          <input
                            type="date"
                            value={localStart}
                            onChange={(e) => setLocalStart(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-750 outline-none focus:border-blue-300 focus:bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-500 mb-1">End Date</label>
                          <input
                            type="date"
                            value={localEnd}
                            onChange={(e) => setLocalEnd(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-750 outline-none focus:border-blue-300 focus:bg-white"
                          />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                          <button
                            onClick={() => {
                              const d = new Date();
                              d.setDate(1);
                              setLocalStart(d.toISOString().split("T")[0]);
                              setLocalEnd(new Date().toISOString().split("T")[0]);
                            }}
                            className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-550 hover:bg-slate-50 transition"
                          >
                            Reset
                          </button>
                          <button
                            onClick={() => {
                              setSearchParams((params) => {
                                params.set("start", localStart);
                                params.set("end", localEnd);
                                return params;
                              });
                              setShowDatePicker(false);
                            }}
                            className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-4">
            {user && (
              <div className="flex items-center gap-3">
                {/* Notifications Bell Dropdown */}
                <div ref={notifRef} className="relative">
                  <button
                    onClick={() => setShowNotificationDropdown(!showNotificationDropdown)}
                    className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    title="Notifications"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadNotificationCount > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-white animate-pulse">
                        {unreadNotificationCount > 9 ? "9+" : unreadNotificationCount}
                      </span>
                    )}
                  </button>

                  {showNotificationDropdown && (
                    <div className="absolute right-0 top-full z-50 mt-2 w-80 sm:w-96 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-200/80 animate-fade-in">
                      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-800">Notifications</span>
                          {unreadNotificationCount > 0 && (
                            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-600">
                              {unreadNotificationCount} new
                            </span>
                          )}
                        </div>
                        {unreadNotificationCount > 0 && (
                          <button
                            onClick={() => markAllNotificationsAsRead()}
                            className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 transition"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Mark all read
                          </button>
                        )}
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                        {notifications.length > 0 ? (
                          notifications.map((n) => {
                            const isTest = n.type === "test_completed";
                            return (
                              <div
                                key={n.id}
                                onClick={() => {
                                  if (!n.isRead) markNotificationAsRead(n.id);
                                  setShowNotificationDropdown(false);
                                  if (n.link) {
                                    window.location.href = n.link;
                                  }
                                }}
                                className={`flex items-start gap-3 p-3.5 transition cursor-pointer hover:bg-slate-50 ${
                                  !n.isRead ? "bg-blue-50/30" : ""
                                }`}
                              >
                                <div className="shrink-0 mt-0.5">
                                  {isTest ? (
                                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 font-bold border border-emerald-200 shadow-sm">
                                      <Beaker className="h-4 w-4" />
                                    </div>
                                  ) : (
                                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700 font-bold border border-blue-200 shadow-sm">
                                      <MessageSquare className="h-4 w-4" />
                                    </div>
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-1">
                                    <p className="text-xs font-bold text-slate-800 truncate">
                                      {n.title}
                                    </p>
                                    {!n.isRead && (
                                      <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0 ring-2 ring-blue-100" />
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-600 line-clamp-2 mt-0.5 leading-relaxed">
                                    {n.message}
                                  </p>
                                  <span className="text-[10px] text-slate-400 mt-1 block font-medium">
                                    {new Date(n.createdAt).toLocaleTimeString([], {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })} • {new Date(n.createdAt).toLocaleDateString()}
                                  </span>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="p-8 text-center text-xs text-slate-500">
                            <Check className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                            No notifications yet. You're all caught up!
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Profile Dropdown */}
                <div ref={profileRef} className="relative">
                  <button
                    onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                    className="flex items-center justify-center rounded-full p-1 hover:bg-slate-50 transition border border-transparent hover:border-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-blue-700 border border-blue-200 text-sm font-bold shadow-sm font-sans shrink-0 overflow-hidden">
                      {user.avatar ? (
                        <img src={user.avatar} alt="Profile" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        user.username ? user.username.charAt(0).toUpperCase() : "U"
                      )}
                    </div>
                  </button>

                  {showProfileDropdown && (
                    <div className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-200/60 animate-fade-in">
                      <div className="px-3 py-2 border-b border-slate-100 mb-1 lg:hidden">
                        <div className="text-xs font-semibold text-slate-700 font-sans">{user.username}</div>
                        <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider font-sans">{user.role}</div>
                      </div>
                      <Link
                        to="/profile"
                        onClick={() => setShowProfileDropdown(false)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-left text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 focus:outline-none"
                      >
                        <User className="h-4 w-4 text-slate-400" />
                        My Profile
                      </Link>
                      <Link
                        to="/settings"
                        onClick={() => setShowProfileDropdown(false)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-left text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 focus:outline-none"
                      >
                        <svg className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        Account Settings
                      </Link>
                      <div className="h-px bg-slate-100 my-1.5" />
                      <button
                        onClick={() => {
                          setShowProfileDropdown(false);
                          logout();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-left text-xs font-semibold text-red-500 transition hover:bg-red-50 hover:text-red-600 focus:outline-none"
                      >
                        <LogOut className="h-4 w-4" />
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-around border-t border-slate-200 bg-white px-2 py-1.5 md:hidden">
        <Link to="/" className={linkClass("/")}>
          <LayoutDashboard className="h-4 w-4" />
        </Link>
        <Link to="/batches" className={linkClass("/batches")}>
          <Activity className="h-4 w-4" />
        </Link>
        <Link to="/materials" className={linkClass("/materials")}>
          <Layers className="h-4 w-4" />
        </Link>
        <Link to="/casting" className={linkClass("/casting")}>
          <CalendarPlus className="h-4 w-4" />
        </Link>
        <Link to="/bricks" className={linkClass("/bricks")}>
          <Grid3X3 className="h-4 w-4" />
        </Link>
        <Link to="/reports" className={linkClass("/reports")}>
          <FileBarChart className="h-4 w-4" />
        </Link>
        <Link to="/workspaces" className={linkClass("/workspaces")}>
          <Briefcase className="h-4 w-4" />
        </Link>
        <Link to="/chat" className={linkClass("/chat")}>
          <div className="relative flex items-center">
            <MessageSquare className="h-4 w-4" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-blue-600 ring-2 ring-white animate-pulse" />
            )}
          </div>
        </Link>
      </div>
    </nav>
  );
};
