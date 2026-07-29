import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../hooks/useApi";
import { GitCommit, ArrowLeft } from "lucide-react";

interface ActivityLog {
    id: string;
    action: string;
    description: string;
    entityType: string;
    entityId: string;
    createdAt: string;
    user?: {
        id: string;
        name: string;
        avatar?: string;
        role: string;
    };
}

export const AuditLog: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchActivity = async () => {
            if (!id) return;
            setLoading(true);
            try {
                const res = await api.get(`/projects/${id}/activity`);
                setActivityLogs(res.data);
                setError(null);
            } catch (err: any) {
                console.error("Failed to load activity", err);
                setError("Failed to load workspace activity log. You may have insufficient permissions.");
            } finally {
                setLoading(false);
            }
        };

        fetchActivity();
    }, [id]);

    return (
        <div className="mx-auto max-w-4xl pt-4">
            <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate("/workspaces")}
                        className="rounded-full bg-white p-2.5 text-slate-400 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-700 hover:shadow"
                    >
                        <ArrowLeft className="h-5 w-5" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-sans flex items-center gap-2">
                            <GitCommit className="h-6 w-6 text-blue-500" />
                            Workspace Audit Log
                        </h1>
                        <p className="text-sm text-slate-500 font-sans">
                            Historical timeline of all actions performed in this workspace
                        </p>
                    </div>
                </div>
            </div>

            <div className="rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_45px_rgba(148,163,184,0.12)] p-8">
                {error && (
                    <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-800 flex items-center gap-2 animate-fade-in">
                        <span className="text-red-500 font-bold shrink-0">⚠️</span>
                        <span>{error}</span>
                    </div>
                )}

                <div className="relative min-h-[400px]">
                    {loading ? (
                        <div className="absolute inset-0 flex items-center justify-center">
                            <div className="flex flex-col items-center gap-2 opacity-50">
                                <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                                <span className="text-xs font-semibold">Loading timeline...</span>
                            </div>
                        </div>
                    ) : activityLogs.length === 0 && !error ? (
                        <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-slate-400">
                            <GitCommit className="mb-2 h-8 w-8 opacity-20" />
                            <span className="text-sm font-semibold">No recent activity detected</span>
                        </div>
                    ) : (
                        <div className="relative border-l-2 border-slate-100 ml-6 pl-8 space-y-8 animate-fade-in py-4">
                            {activityLogs.map((log) => (
                                <div key={log.id} className="relative group">
                                    <div className="absolute -left-[45px] top-0 flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 border-4 border-white shadow-sm overflow-hidden text-[10px] font-bold text-blue-700 uppercase z-10 transition-transform group-hover:scale-110">
                                        {log.user?.avatar ? (
                                            <img
                                                src={log.user.avatar}
                                                className="object-cover w-full h-full"
                                                referrerPolicy="no-referrer"
                                                alt={log.user.name}
                                            />
                                        ) : (
                                            log.user?.name.charAt(0) || "?"
                                        )}
                                    </div>
                                    <div className="bg-slate-50/70 rounded-2xl border border-slate-150 p-4 transition-all hover:bg-white hover:shadow-md hover:border-blue-100">
                                        <div className="flex items-start justify-between gap-4 flex-wrap">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="text-sm font-bold text-slate-800 tracking-tight">
                                                        {log.user?.name || "System"}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider shadow-sm">
                                                        {log.entityType}
                                                    </span>
                                                </div>
                                                <p className="text-sm text-slate-600 font-medium">
                                                    {log.action === "started_curing"
                                                        ? log.description
                                                        : log.action === "recorded_test"
                                                            ? log.description
                                                            : log.description}
                                                </p>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <span className="text-[11px] text-slate-400 font-semibold bg-slate-100 px-2 py-1 rounded-lg">
                                                    {new Date(log.createdAt).toLocaleString(undefined, {
                                                        dateStyle: "medium",
                                                        timeStyle: "short",
                                                    })}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
