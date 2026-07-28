import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../hooks/useApi";
import {
  Check,
  Database,
  Eye,
  Layers,
  TestTube,
  Copy,
  CheckCircle2,
  Trash2,
  LogOut,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const panelClass =
  "rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_45px_rgba(148,163,184,0.18)]";

const axisColor = "#94a3b8";
const gridColor = "#e2e8f0";

const tooltipStyle: React.CSSProperties = {
  backgroundColor: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: "16px",
  color: "#0f172a",
  fontSize: "12px",
  boxShadow: "0 16px 40px rgba(15, 23, 42, 0.12)",
};

const formatShortDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });

const metricTone = {
  blue: {
    icon: "bg-blue-50 text-blue-600",
    delta: "bg-emerald-50 text-emerald-600",
  },
  emerald: {
    icon: "bg-emerald-50 text-emerald-600",
    delta: "bg-emerald-50 text-emerald-600",
  },
  orange: {
    icon: "bg-orange-50 text-orange-600",
    delta: "bg-orange-50 text-orange-600",
  },
  violet: {
    icon: "bg-violet-50 text-violet-600",
    delta: "bg-rose-50 text-rose-600",
  },
} as const;

const DashboardMetric: React.FC<{
  title: string;
  value: string | number;
  delta: string;
  subtitle: string;
  icon: React.ReactNode;
  tone: keyof typeof metricTone;
}> = ({ title, value, delta, subtitle, icon, tone }) => (
  <div className={`${panelClass} p-5`}>
    <div className="mb-4 flex items-center justify-between">
      <span className="text-sm font-semibold text-slate-700">{title}</span>
      <div className={`flex h-9 w-9 items-center justify-center rounded-2xl ${metricTone[tone].icon}`}>{icon}</div>
    </div>
    <div className="text-[2rem] font-semibold tracking-tight text-slate-950">{value}</div>
    <div className="mt-3 flex items-center gap-2">
      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${metricTone[tone].delta}`}>{delta}</span>
      <span className="text-xs text-slate-400">{subtitle}</span>
    </div>
  </div>
);

const SectionCard: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, children, className = "" }) => (
  <section className={`${panelClass} p-6 ${className}`}>
    <div className="mb-5 flex items-start justify-between gap-4">
      <div>
        <h3 className="text-[1.35rem] font-semibold tracking-tight text-slate-950">{title}</h3>
        {subtitle && <p className="mt-1 text-sm text-slate-550">{subtitle}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

export const Dashboard: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { user, activeProjectId, activeProjectName, setActiveProject } = useAuth();

  const startDate = useMemo(() => {
    if (searchParams.get("start")) return searchParams.get("start")!;
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split("T")[0];
  }, [searchParams]);

  const endDate = useMemo(() => {
    if (searchParams.get("end")) return searchParams.get("end")!;
    return new Date().toISOString().split("T")[0];
  }, [searchParams]);

  // Queries scoped to x-project-id in hooks
  const { data: materials = [], isLoading: loadMats } = useQuery<any[]>({
    queryKey: ["materials"],
    queryFn: () => api.get("/materials").then((res) => res.data),
  });

  const { data: batches = [], isLoading: loadBatches } = useQuery<any[]>({
    queryKey: ["batches"],
    queryFn: () => api.get("/batches").then((res) => res.data),
  });

  const { data: bricks = [], isLoading: loadBricks } = useQuery<any[]>({
    queryKey: ["bricks"],
    queryFn: () => api.get("/bricks").then((res) => res.data),
  });

  const loading = loadMats || loadBatches || loadBricks;
  const today = new Date();

  // Filter batches and bricks based on selected date range (inclusive)
  const filteredBricks = useMemo(() => {
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    return bricks.filter((brick) => {
      const castDate = new Date(brick.casting_date);
      return castDate >= start && castDate <= end;
    });
  }, [bricks, startDate, endDate]);

  const filteredBatches = useMemo(() => {
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    return batches.filter((b) => {
      const castDate = new Date(b.casting_date);
      return castDate >= start && castDate <= end;
    });
  }, [batches, startDate, endDate]);

  const totalMaterials = materials.length;
  const totalBatches = filteredBatches.length;
  const totalBricks = filteredBricks.length;
  const completedBricks = filteredBricks.filter((brick) => brick.status === "Completed");
  const readyBricks = filteredBricks.filter((brick) => brick.status === "Ready for Testing" || brick.status === "Measurements Added");

  const pendingCtmTests = filteredBricks.filter((brick) => {
    const curingFinished = brick.curing_end && new Date(brick.curing_end) <= today;
    return curingFinished && !brick.ctmTest;
  });

  const timelineMap: Record<string, number> = {};
  filteredBricks.forEach((brick) => {
    const dateKey = new Date(brick.casting_date).toISOString().split("T")[0];
    timelineMap[dateKey] = (timelineMap[dateKey] || 0) + 1;
  });
  const timelineData = Object.entries(timelineMap)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const overviewSeries = timelineData.map((item, index) => {
    const previous = index > 0 ? timelineData[index - 1].count : item.count;
    return { date: item.date, current: item.count, previous };
  });

  const topBatches = [...filteredBatches]
    .map((batch) => {
      const batchBricks = filteredBricks.filter((brick) => brick.batch_id === batch.id);
      const completedCount = batchBricks.filter((brick) => brick.status === "Completed").length;
      const ctmAvg =
        batchBricks.filter((brick) => brick.ctmTest).length > 0
          ? batchBricks.filter((brick) => brick.ctmTest).reduce((sum, brick) => sum + brick.ctmTest.compressive_strength, 0) /
          batchBricks.filter((brick) => brick.ctmTest).length
          : 0;
      return {
        id: batch.id,
        name: batch.batch_name,
        code: batch.batch_code,
        total: batch.number_of_bricks,
        completed: completedCount,
        ctmAvg: parseFloat(ctmAvg.toFixed(2)),
        materials: batch.materials?.length || 0,
      };
    })
    .sort((a, b) => b.completed - a.completed || b.total - a.total)
    .slice(0, 5);

  const completionRate = totalBricks > 0 ? Math.round((completedBricks.length / totalBricks) * 100) : 0;

  // Workspace Collaboration States & Logic
  const [userProjects, setUserProjects] = useState<any[]>([]);
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [newProjNameInput, setNewProjNameInput] = useState("");
  const [joining, setJoining] = useState(false);
  const [creating, setCreating] = useState(false);
  const [collabError, setCollabError] = useState<string | null>(null);
  const [collabSuccess, setCollabSuccess] = useState<string | null>(null);

  const fetchUserProjects = useCallback(async () => {
    if (!user?.id) return;
    try {
      const res = await api.get(`/projects/user/${user.id}`);
      setUserProjects(res.data);
    } catch (e) {
      console.error("Failed to fetch workspaces", e);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchUserProjects();
  }, [fetchUserProjects, activeProjectId]);

  const handleJoinProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCodeInput.trim() || !user?.id) return;
    setJoining(true);
    setCollabError(null);
    setCollabSuccess(null);
    try {
      const res = await api.post(`/projects/join/${inviteCodeInput.trim()}`, {
        userId: user.id,
      });
      const project = res.data.project;
      setCollabSuccess(`Successfully joined "${project.name}"!`);
      setInviteCodeInput("");
      fetchUserProjects();
      setActiveProject(project.id, project.name);
    } catch (err: any) {
      setCollabError(err.response?.data?.error || "Invalid invite code or already joined.");
    } finally {
      setJoining(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjNameInput.trim() || !user?.id) return;
    setCreating(true);
    setCollabError(null);
    setCollabSuccess(null);
    try {
      const res = await api.post("/projects", {
        name: newProjNameInput.trim(),
        userId: user.id,
      });
      setCollabSuccess(`Created workspace "${res.data.name}"!`);
      setNewProjNameInput("");
      fetchUserProjects();
      setActiveProject(res.data.id, res.data.name);
    } catch (err: any) {
      setCollabError("Failed to create project workspace.");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteProject = async (projectId: string, name: string) => {
    if (!user?.id) return;
    if (!window.confirm(`Are you sure you want to permanently delete workspace "${name}"?\nThis will delete all materials, batches, and bricks inside it.`)) return;

    setCollabError(null);
    setCollabSuccess(null);
    try {
      await api.delete(`/projects/${projectId}`, {
        data: { userId: user.id }
      });
      setCollabSuccess(`Successfully deleted workspace "${name}".`);

      // If deleted active project, select another one
      if (projectId === activeProjectId) {
        const nextProj = userProjects.find((p) => p.id !== projectId);
        if (nextProj) {
          setActiveProject(nextProj.id, nextProj.name);
        } else {
          // If no workspaces left, auto-create one
          const res = await api.post("/projects", {
            name: "Default Workspace",
            userId: user.id,
          });
          setActiveProject(res.data.id, res.data.name);
        }
      } else {
        fetchUserProjects();
      }
    } catch (err: any) {
      setCollabError(err.response?.data?.error || "Failed to delete workspace.");
    }
  };

  const handleLeaveProject = async (projectId: string, name: string) => {
    if (!user?.id) return;
    if (!window.confirm(`Are you sure you want to leave workspace "${name}"?`)) return;

    setCollabError(null);
    setCollabSuccess(null);
    try {
      await api.post(`/projects/${projectId}/leave`, {
        userId: user.id
      });
      setCollabSuccess(`Successfully left workspace "${name}".`);

      // If left active project, select another one
      if (projectId === activeProjectId) {
        const nextProj = userProjects.find((p) => p.id !== projectId);
        if (nextProj) {
          setActiveProject(nextProj.id, nextProj.name);
        } else {
          // If no workspaces left, auto-create one
          const res = await api.post("/projects", {
            name: "Default Workspace",
            userId: user.id,
          });
          setActiveProject(res.data.id, res.data.name);
        }
      } else {
        fetchUserProjects();
      }
    } catch (err: any) {
      setCollabError(err.response?.data?.error || "Failed to leave workspace.");
    }
  };

  const activeProj = userProjects.find((p) => p.id === activeProjectId);

  if (loading) {
    return (
      <div className="rounded-[36px] bg-[#edf1f6] p-6 md:p-8">
        <div className="animate-pulse space-y-6">
          <div className={`${panelClass} h-20 bg-white/80`} />
          <div className="grid gap-4 md:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className={`${panelClass} h-40 bg-white/80`} />
            ))}
          </div>
          <div className={`${panelClass} h-[340px] bg-white/80`} />
          <div className={`${panelClass} h-[320px] bg-white/80`} />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-[36px] bg-[#edf1f6] p-4 md:p-6">
        <div className="space-y-6">
          {/* Title */}
          <section>
            <h1 className="text-[2.2rem] font-semibold tracking-tight text-slate-950">Dashboard</h1>
          </section>

          {/* KPI Metric Cards */}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <DashboardMetric
              title="Materials"
              value={totalMaterials}
              delta={`+${Math.max(1, totalMaterials)}%`}
              subtitle="vs. initial catalog"
              icon={<Layers className="h-4 w-4" />}
              tone="blue"
            />
            <DashboardMetric
              title="Batches"
              value={totalBatches}
              delta={`+${Math.max(1, totalBatches)}%`}
              subtitle="active batch records"
              icon={<Database className="h-4 w-4" />}
              tone="emerald"
            />
            <DashboardMetric
              title="Ready for Testing"
              value={readyBricks.length}
              delta={`${readyBricks.length > 0 ? "+" : ""}${readyBricks.length}`}
              subtitle="specimens awaiting tests"
              icon={<Eye className="h-4 w-4" />}
              tone="orange"
            />
            <DashboardMetric
              title="Completed"
              value={completedBricks.length}
              delta={`${completionRate}%`}
              subtitle="completion rate"
              icon={<Check className="h-4 w-4" />}
              tone="violet"
            />
          </div>

          {/* Core App Grid in 2 Columns */}
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            {/* Left Content Column */}
            <div className="space-y-6">
              {/* Dashboard Overview Charts */}
              <SectionCard title="Dashboard Overview">
                <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
                  <div className="flex flex-col justify-between rounded-[24px] border border-slate-100 bg-slate-50/70 p-5">
                    <div>
                      <div className="text-sm font-semibold text-slate-700 font-sans">Total Specimens</div>
                      <div className="mt-6 text-5xl font-semibold tracking-tight text-slate-950 font-sans">{totalBricks}</div>
                      <div className="mt-4 flex items-center gap-2">
                        <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-600 font-sans">
                          +{Math.max(1, completedBricks.length)}%
                        </span>
                        <span className="text-xs text-slate-400 font-sans">vs. recent cycle</span>
                      </div>
                    </div>
                    <div className="mt-6 grid gap-3 md:grid-cols-3 lg:grid-cols-1">
                      <div className="rounded-[20px] bg-white p-3 shadow-sm border border-slate-100">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400 font-sans">
                          <Database className="h-3.5 w-3.5 text-blue-500" />
                          Batches
                        </div>
                        <div className="mt-2 text-2xl font-semibold text-slate-950 font-sans">{totalBatches}</div>
                      </div>
                      <div className="rounded-[20px] bg-white p-3 shadow-sm border border-slate-100">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400 font-sans">
                          <Layers className="h-3.5 w-3.5 text-emerald-500" />
                          Materials
                        </div>
                        <div className="mt-2 text-2xl font-semibold text-slate-950 font-sans">{totalMaterials}</div>
                      </div>
                      <div className="rounded-[20px] bg-white p-3 shadow-sm border border-slate-100">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400 font-sans">
                          <TestTube className="h-3.5 w-3.5 text-orange-500" />
                          Pending
                        </div>
                        <div className="mt-2 text-2xl font-semibold text-slate-950 font-sans">{pendingCtmTests.length}</div>
                      </div>
                    </div>
                  </div>

                  <div className="h-[290px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={overviewSeries} margin={{ top: 12, right: 10, left: -18, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="4 4" />
                        <XAxis dataKey="date" tickFormatter={formatShortDate} tickLine={false} axisLine={false} stroke={axisColor} fontSize={11} />
                        <YAxis tickLine={false} axisLine={false} stroke={axisColor} fontSize={11} />
                        <Tooltip contentStyle={tooltipStyle} labelFormatter={(value) => formatShortDate(String(value))} />
                        <Line type="monotone" dataKey="previous" stroke="#cbd5e1" strokeDasharray="5 5" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="current" stroke="#2563eb" strokeWidth={3} dot={false} activeDot={{ r: 5 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </SectionCard>

              {/* Best Performing Batches Table */}
              <SectionCard title="Best Performing Batches">
                <div className="overflow-hidden rounded-[24px] border border-slate-100 bg-white">
                  <table className="min-w-full divide-y divide-slate-100">
                    <thead className="bg-slate-50/70">
                      <tr className="text-left text-xs font-semibold uppercase tracking-[0.14em] text-slate-400 font-sans">
                        <th className="px-5 py-4">Code</th>
                        <th className="px-5 py-4">Batch</th>
                        <th className="px-5 py-4">Total</th>
                        <th className="px-5 py-4">Completed</th>
                        <th className="px-5 py-4">CTM Avg</th>
                        <th className="px-5 py-4">Materials</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {topBatches.length > 0 ? (
                        topBatches.map((batch) => (
                          <tr key={batch.id} className="text-sm text-slate-600 font-sans">
                            <td className="px-5 py-4 font-medium text-slate-405">{batch.code}</td>
                            <td className="px-5 py-4 font-semibold text-slate-800">{batch.name}</td>
                            <td className="px-5 py-4">{batch.total}</td>
                            <td className="px-5 py-4 text-emerald-600">{batch.completed}</td>
                            <td className="px-5 py-4">{batch.ctmAvg > 0 ? `${batch.ctmAvg} MPa` : "N/A"}</td>
                            <td className="px-5 py-4">{batch.materials}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500 font-sans animate-pulse">
                            No batch records available yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            </div>

            {/* Right Collaborative Sidebar Column */}
            <div className="space-y-6">
              <section className={`${panelClass} p-6 bg-white border border-slate-200`}>
                <h3 className="text-[1.35rem] font-semibold tracking-tight text-slate-950 font-sans mb-1.5">Collaboration Hub</h3>
                <p className="text-xs text-slate-500 font-sans leading-relaxed mb-5">
                  Manage workspace projects, invite research partners, and transition between active scopes.
                </p>

                {/* Active Project Details Card */}
                <div className="rounded-[20px] bg-blue-50/70 border border-blue-100/60 p-4.5 mb-6">
                  <div className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mb-1 font-sans">Active Workspace</div>
                  <h4 className="text-sm font-bold text-slate-850 truncate font-sans" title={activeProjectName || "Default Workspace"}>
                    {activeProjectName || "Default Workspace"}
                  </h4>

                  {activeProj?.inviteCode && (
                    <div className="text-xs text-slate-550 font-mono mt-3 select-all bg-white border border-slate-200/60 px-3 py-2 rounded-xl flex items-center justify-between">
                      <span className="truncate pr-2 font-semibold">Code: {activeProj.inviteCode}</span>
                      <button
                        onClick={() => {
                          const url = `${window.location.origin}/invite/${activeProj.inviteCode}`;
                          navigator.clipboard.writeText(url);
                          setCollabSuccess("Invite link copied!");
                          setTimeout(() => setCollabSuccess(null), 2500);
                        }}
                        className="p-1.5 text-blue-600 hover:text-blue-800 rounded-lg hover:bg-slate-50 shrink-0 transition"
                        title="Copy direct invite link"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Status Banners */}
                {collabSuccess && (
                  <div className="mb-5 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 rounded-xl p-3.5 flex items-center gap-2 animate-fade-in">
                    <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                    <span>{collabSuccess}</span>
                  </div>
                )}
                {collabError && (
                  <div className="mb-5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl p-3.5 flex items-center gap-2 animate-fade-in">
                    <span className="shrink-0 font-bold text-red-500">⚠️</span>
                    <span>{collabError}</span>
                  </div>
                )}

                {/* Switch Workspace */}
                <div className="mb-6">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] mb-2.5 font-sans">Switch Workspace</div>
                  <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
                    {userProjects.map((proj) => {
                      const isOwner = user?.role === "Admin" || proj.members?.find((m: any) => m.userId === user?.id)?.role === "Owner";
                      return (
                        <div
                          key={proj.id}
                          className={`group flex items-center justify-between rounded-xl border px-3 py-2 transition ${proj.id === activeProjectId
                            ? "bg-blue-50/70 border-blue-200/50 text-blue-600"
                            : "bg-transparent border-transparent text-slate-650 hover:bg-slate-50 hover:text-slate-850"
                            }`}
                        >
                          <button
                            onClick={() => setActiveProject(proj.id, proj.name)}
                            className="flex-1 text-left text-xs font-semibold truncate font-sans mr-2 focus:outline-none"
                          >
                            {proj.name}
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {proj.id === activeProjectId && (
                              <span className="h-1.5 w-1.5 rounded-full bg-blue-600 mr-1" />
                            )}

                            {isOwner ? (
                              <button
                                onClick={() => handleDeleteProject(proj.id, proj.name)}
                                className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition opacity-60 hover:opacity-100"
                                title="Delete workspace permanently"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleLeaveProject(proj.id, proj.name)}
                                className="p-1 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition opacity-60 hover:opacity-100"
                                title="Leave workspace"
                              >
                                <LogOut className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Join Project Form */}
                <div className="border-t border-slate-100 pt-5 mb-5">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] mb-2.5 font-sans">Join Workspace with Code</div>
                  <form onSubmit={handleJoinProject} className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={inviteCodeInput}
                      onChange={(e) => setInviteCodeInput(e.target.value)}
                      placeholder="e.g. 5x7Yp9"
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-300 focus:bg-white transition"
                    />
                    <button
                      type="submit"
                      disabled={joining}
                      className="rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 shrink-0 flex items-center justify-center transition"
                    >
                      {joining ? "..." : "Join"}
                    </button>
                  </form>
                </div>

                {/* Create Project Form */}
                <div className="border-t border-slate-100 pt-5">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.12em] mb-2.5 font-sans">Create New Workspace</div>
                  <form onSubmit={handleCreateProject} className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={newProjNameInput}
                      onChange={(e) => setNewProjNameInput(e.target.value)}
                      placeholder="Workspace name..."
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-300 focus:bg-white transition"
                    />
                    <button
                      type="submit"
                      disabled={creating}
                      className="rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50 shrink-0 flex items-center justify-center transition"
                    >
                      {creating ? "..." : "Create"}
                    </button>
                  </form>
                </div>
              </section>
            </div>
          </div>
        </div >
      </div >
    </>
  );
};
