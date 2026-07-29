import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../hooks/useApi";
import {
    Trash2,
    LogOut,
    Plus,
    Share2,
    CheckCircle2,
    Edit2,
    Check,
    X,
    Users,
    Copy,
    FolderOpen,
    History
} from "lucide-react";

interface ProjectMember {
    id: string;
    role: string;
    user: {
        id: string;
        name: string;
        email: string;
        avatar?: string;
    };
}

interface Project {
    id: string;
    name: string;
    inviteCode: string;
    members?: ProjectMember[];
}

const panelClass =
    "rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_45px_rgba(148,163,184,0.12)] p-6";

export const Workspaces: React.FC = () => {
    const { user, activeProjectId, setActiveProject } = useAuth();
    const navigate = useNavigate();
    const [workspaces, setWorkspaces] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    // Forms
    const [newProjName, setNewProjName] = useState("");
    const [inviteCode, setInviteCode] = useState("");
    const [creating, setCreating] = useState(false);
    const [joining, setJoining] = useState(false);

    // Inline editing
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState("");
    const [updating, setUpdating] = useState(false);

    // Modals
    const [rosterModal, setRosterModal] = useState<Project | null>(null);

    const handleViewActivity = (project: Project) => {
        navigate(`/workspaces/${project.id}/activity`);
    };

    const fetchWorkspaces = useCallback(async () => {
        if (!user?.id) return;
        try {
            const res = await api.get(`/projects/user/${user.id}`);
            setWorkspaces(res.data);
        } catch (err: any) {
            setError("Failed to fetch workspaces.");
        } finally {
            setLoading(false);
        }
    }, [user?.id]);

    useEffect(() => {
        fetchWorkspaces();
    }, [fetchWorkspaces]);

    const handleCreateWorkspace = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newProjName.trim() || !user?.id) return;
        setCreating(true);
        setError(null);
        setSuccess(null);
        try {
            const res = await api.post("/projects", {
                name: newProjName.trim(),
                userId: user.id,
            });
            setSuccess(`Workspace "${res.data.name}" created successfully!`);
            setNewProjName("");
            await fetchWorkspaces();
            setActiveProject(res.data.id, res.data.name);
        } catch (err) {
            setError("Failed to create workspace.");
        } finally {
            setCreating(false);
        }
    };

    const handleJoinWorkspace = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inviteCode.trim() || !user?.id) return;
        setJoining(true);
        setError(null);
        setSuccess(null);
        try {
            const res = await api.post(`/projects/join/${inviteCode.trim()}`, {
                userId: user.id,
            });
            const project = res.data.project;
            setSuccess(`Successfully joined "${project.name}"!`);
            setInviteCode("");
            await fetchWorkspaces();
            setActiveProject(project.id, project.name);
        } catch (err: any) {
            setError(err.response?.data?.error || "Invalid invite code or already member.");
        } finally {
            setJoining(false);
        }
    };

    const handleRenameWorkspace = async (id: string) => {
        if (!editName.trim() || !user?.id) return;
        setUpdating(true);
        setError(null);
        try {
            const res = await api.put(`/projects/${id}`, {
                name: editName.trim(),
                userId: user.id,
            });
            setSuccess(`Workspace renamed to "${res.data.name}".`);
            setEditingId(null);
            setEditName("");
            await fetchWorkspaces();

            // If we renamed the active workspace, update active project details
            if (id === activeProjectId) {
                setActiveProject(res.data.id, res.data.name);
            }
        } catch (err: any) {
            setError(err.response?.data?.error || "Failed to rename workspace.");
        } finally {
            setUpdating(false);
        }
    };

    const handleDeleteWorkspace = async (id: string, name: string) => {
        if (!user?.id) return;
        if (!window.confirm(`Are you sure you want to permanently delete "${name}"?\nAll associated materials, batches, and bricks will be permanently lost.`)) return;

        setError(null);
        setSuccess(null);
        try {
            await api.delete(`/projects/${id}`, {
                data: { userId: user.id }
            });
            setSuccess(`Workspace "${name}" has been deleted.`);

            // Switch active if we deleted the active one
            if (id === activeProjectId) {
                const next = workspaces.find((w) => w.id !== id);
                if (next) {
                    setActiveProject(next.id, next.name);
                } else {
                    // Provision default
                    const res = await api.post("/projects", {
                        name: "Default Workspace",
                        userId: user.id,
                    });
                    setActiveProject(res.data.id, res.data.name);
                }
            } else {
                await fetchWorkspaces();
            }
        } catch (err: any) {
            setError(err.response?.data?.error || "Failed to delete workspace.");
        }
    };

    const handleLeaveWorkspace = async (id: string, name: string) => {
        if (!user?.id) return;
        if (!window.confirm(`Are you sure you want to leave workspace "${name}"?`)) return;

        setError(null);
        setSuccess(null);
        try {
            await api.post(`/projects/${id}/leave`, {
                userId: user.id,
            });
            setSuccess(`You have left workspace "${name}".`);

            // Switch active if we left the active one
            if (id === activeProjectId) {
                const next = workspaces.find((w) => w.id !== id);
                if (next) {
                    setActiveProject(next.id, next.name);
                } else {
                    // Provision default
                    const res = await api.post("/projects", {
                        name: "Default Workspace",
                        userId: user.id,
                    });
                    setActiveProject(res.data.id, res.data.name);
                }
            } else {
                await fetchWorkspaces();
            }
        } catch (err: any) {
            setError(err.response?.data?.error || "Failed to leave workspace.");
        }
    };

    const handleCopyLink = (code: string) => {
        const url = `${window.location.origin}/invite/${code}`;
        navigator.clipboard.writeText(url);
        setSuccess("Workspace invite link copied to clipboard!");
        setTimeout(() => setSuccess(null), 3000);
    };

    if (loading) {
        return (
            <div className="flex h-96 items-center justify-center">
                <div className="flex flex-col items-center gap-2">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                    <span className="text-xs font-semibold text-slate-500">Loading workspaces...</span>
                </div>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            {/* Page Header */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-sans">Workspace Management</h1>
                    <p className="text-sm text-slate-500 font-sans">Manage your collaborative work groups, project scopes, and research sharing.</p>
                </div>
            </div>

            {/* Alerts */}
            {success && (
                <div className="rounded-2xl border border-green-200 bg-green-50 p-4 text-xs font-semibold text-green-800 flex items-center gap-2 animate-fade-in">
                    <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                    <span>{success}</span>
                </div>
            )}
            {error && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-800 flex items-center gap-2 animate-fade-in">
                    <span className="text-red-500 font-bold shrink-0">⚠️</span>
                    <span>{error}</span>
                </div>
            )}

            {/* Forms Grid */}
            <div className="grid gap-6 md:grid-cols-2">
                <div className={panelClass}>
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-2 font-sans">Create a New Workspace</h3>
                    <p className="text-xs text-slate-500 mb-4 font-sans">Set up a fresh project team directory for scoped batches and castings.</p>
                    <form onSubmit={handleCreateWorkspace} className="flex gap-2">
                        <input
                            type="text"
                            required
                            value={newProjName}
                            onChange={(e) => setNewProjName(e.target.value)}
                            placeholder="Workspace Name..."
                            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-blue-300 focus:bg-white transition"
                        />
                        <button
                            type="submit"
                            disabled={creating}
                            className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-5 py-2.5 transition flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                        >
                            <Plus className="h-4 w-4" />
                            {creating ? "..." : "Create"}
                        </button>
                    </form>
                </div>

                <div className={panelClass}>
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-2 font-sans">Join Workspace with Code</h3>
                    <p className="text-xs text-slate-500 mb-4 font-sans">Accept a colleague's token to collaborate on their research data.</p>
                    <form onSubmit={handleJoinWorkspace} className="flex gap-2">
                        <input
                            type="text"
                            required
                            value={inviteCode}
                            onChange={(e) => setInviteCode(e.target.value)}
                            placeholder="e.g. invite-5a7Xk9"
                            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-blue-300 focus:bg-white transition"
                        />
                        <button
                            type="submit"
                            disabled={joining}
                            className="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-semibold text-xs px-5 py-2.5 transition flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                        >
                            <Share2 className="h-4 w-4" />
                            {joining ? "..." : "Join"}
                        </button>
                    </form>
                </div>
            </div>

            {/* Workspaces List */}
            <div className={panelClass}>
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 font-sans">Your Workspaces</h3>
                <div className="overflow-hidden rounded-2xl border border-slate-150 bg-white">
                    <table className="min-w-full divide-y divide-slate-150">
                        <thead className="bg-slate-50/70">
                            <tr className="text-left text-xs font-semibold uppercase tracking-[0.12em] text-slate-400 font-sans">
                                <th className="px-5 py-3.5">Workspace Name</th>
                                <th className="px-5 py-3.5">My Role</th>
                                <th className="px-5 py-3.5">Teammates</th>
                                <th className="px-5 py-3.5">Join Code</th>
                                <th className="px-5 py-3.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {workspaces.map((proj) => {
                                const myMember = proj.members?.find((m) => m.user?.id === user?.id);
                                const role = myMember?.role || "Member";
                                const isOwner = user?.role === "Admin" || role === "Owner";
                                const isActive = proj.id === activeProjectId;

                                return (
                                    <tr
                                        key={proj.id}
                                        className={`text-sm font-sans transition hover:bg-slate-50/50 ${isActive ? "bg-blue-50/20" : ""
                                            }`}
                                    >
                                        <td className="px-5 py-4">
                                            {editingId === proj.id ? (
                                                <div className="flex items-center gap-2 max-w-xs">
                                                    <input
                                                        type="text"
                                                        value={editName}
                                                        onChange={(e) => setEditName(e.target.value)}
                                                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-300"
                                                    />
                                                    <button
                                                        onClick={() => handleRenameWorkspace(proj.id)}
                                                        disabled={updating}
                                                        className="p-1.5 text-green-600 hover:bg-green-50 rounded-md transition"
                                                        title="Save"
                                                    >
                                                        <Check className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        onClick={() => setEditingId(null)}
                                                        className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-md transition"
                                                        title="Cancel"
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-2.5">
                                                    <span className="font-semibold text-slate-850">{proj.name}</span>
                                                    {isActive && (
                                                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                                                            Active
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-5 py-4">
                                            <span
                                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${isOwner
                                                    ? "bg-slate-100 text-slate-800"
                                                    : "bg-emerald-100 text-emerald-800"
                                                    }`}
                                            >
                                                {role}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4">
                                            <button
                                                onClick={() => setRosterModal(proj)}
                                                className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold hover:text-blue-600 transition cursor-pointer"
                                            >
                                                <Users className="h-3.5 w-3.5" />
                                                <span className="underline decoration-slate-300 underline-offset-2">{proj.members?.length || 1} members</span>
                                            </button>
                                        </td>
                                        <td className="px-5 py-4 font-semibold text-xs text-slate-600 font-mono">
                                            {proj.inviteCode}
                                        </td>
                                        <td className="px-5 py-4 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                {!isActive && (
                                                    <button
                                                        onClick={() => setActiveProject(proj.id, proj.name)}
                                                        className="p-1.5 text-xs font-bold text-blue-650 hover:bg-blue-50 rounded-lg transition mr-1 flex items-center gap-1"
                                                        title="Switch to this workspace"
                                                    >
                                                        <FolderOpen className="h-3.5 w-3.5" />
                                                        <span>Quick Switch</span>
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleViewActivity(proj)}
                                                    className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                                    title="View Activity History"
                                                >
                                                    <History className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    onClick={() => handleCopyLink(proj.inviteCode)}
                                                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
                                                    title="Copy direct invite link"
                                                >
                                                    <Copy className="h-3.5 w-3.5" />
                                                </button>
                                                {isOwner && editingId !== proj.id && (
                                                    <button
                                                        onClick={() => {
                                                            setEditingId(proj.id);
                                                            setEditName(proj.name);
                                                        }}
                                                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
                                                        title="Rename workspace"
                                                    >
                                                        <Edit2 className="h-3.5 w-3.5" />
                                                    </button>
                                                )}
                                                {isOwner ? (
                                                    <button
                                                        onClick={() => handleDeleteWorkspace(proj.id, proj.name)}
                                                        className="p-1.5 text-slate-400 hover:text-red-650 hover:bg-red-50 rounded-lg transition"
                                                        title="Delete workspace permanently"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                ) : (
                                                    <button
                                                        onClick={() => handleLeaveWorkspace(proj.id, proj.name)}
                                                        className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition"
                                                        title="Leave workspace"
                                                    >
                                                        <LogOut className="h-3.5 w-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ROSTER MODAL */}
            {rosterModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="w-full max-w-md rounded-[24px] bg-white shadow-2xl p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-slate-800 font-sans">Workspace Roster</h2>
                            <button onClick={() => setRosterModal(null)} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition">
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <p className="text-xs text-slate-500 mb-6 font-sans">Members with active access to <span className="font-bold">{rosterModal.name}</span></p>

                        <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
                            {rosterModal.members?.map((member) => (
                                <div key={member.id} className="flex items-center gap-3 p-3 rounded-2xl border border-slate-100 bg-slate-50">
                                    <div className="flex bg-blue-100 text-blue-700 h-10 w-10 shrink-0 items-center justify-center rounded-full font-bold text-sm shadow-inner uppercase overflow-hidden">
                                        {member.user.avatar ? <img src={member.user.avatar} className="object-cover w-full h-full" referrerPolicy="no-referrer" /> : member.user.name.charAt(0)}
                                    </div>
                                    <div className="flex-1">
                                        <div className="text-sm font-bold text-slate-800 font-sans">{member.user.name} <span className="text-[10px] text-slate-400 block">{member.user.email}</span></div>
                                    </div>
                                    <span className={`px-2 py-1 text-[10px] font-bold rounded-full ${member.role === 'Owner' ? 'bg-slate-200 text-slate-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                        {member.role}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
