import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../hooks/useApi";
import { Link } from "react-router-dom";
import { User, Briefcase, Mail, Shield, ChevronRight } from "lucide-react";

interface ProjectMember {
    id: string;
    role: string;
}

interface Project {
    id: string;
    name: string;
    members?: ProjectMember[];
}

const panelClass = "rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_45px_rgba(148,163,184,0.12)] p-8";

export const Profile: React.FC = () => {
    const { user } = useAuth();
    const [workspaces, setWorkspaces] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchUserProjects = async () => {
            if (!user?.id) return;
            try {
                const res = await api.get(`/projects/user/${user.id}`);
                setWorkspaces(res.data || []);
            } catch (err) {
                console.error("Failed to load user projects:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchUserProjects();
    }, [user?.id]);

    if (!user) return null;

    const initial = user.username ? user.username.charAt(0).toUpperCase() : "U";

    return (
        <div className="mx-auto max-w-4xl space-y-8">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 font-sans">
                    My Profile
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                    View your session identity, workspace role, and collaborative project memberships.
                </p>
            </div>

            <div className="grid gap-8 md:grid-cols-3">
                {/* Profile Card */}
                <div className={`${panelClass} md:col-span-1 flex flex-col items-center text-center justify-center`}>
                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-100 text-blue-600 text-3xl font-bold shadow-sm mb-4">
                        {initial}
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 font-sans">{user.username}</h2>
                    <span className="mt-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {user.role}
                    </span>

                    <div className="mt-8 w-full border-t border-slate-100 pt-6">
                        <Link
                            to="/settings"
                            className="inline-flex w-full justify-center items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition shadow-sm"
                        >
                            Account Settings
                        </Link>
                    </div>
                </div>

                {/* Member Details & Workspaces */}
                <div className={`${panelClass} md:col-span-2 space-y-8`}>
                    {/* Identity details */}
                    <div>
                        <h3 className="text-base font-bold text-slate-900 mb-4 font-sans">Identity Details</h3>
                        <div className="space-y-4">
                            <div className="flex items-center gap-4 text-sm">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-400 border border-slate-100">
                                    <User className="h-5 w-5" />
                                </div>
                                <div>
                                    <p className="text-xs font-medium text-slate-400">Username</p>
                                    <p className="font-semibold text-slate-700">{user.username}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-4 text-sm">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-400 border border-slate-100">
                                    <Mail className="h-5 w-5" />
                                </div>
                                <div>
                                    <p className="text-xs font-medium text-slate-400">Email Address</p>
                                    <p className="font-semibold text-slate-700">{user.email || "No email linked"}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-4 text-sm">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-400 border border-slate-100">
                                    <Shield className="h-5 w-5" />
                                </div>
                                <div>
                                    <p className="text-xs font-medium text-slate-400">System Role</p>
                                    <p className="font-semibold text-slate-700">{user.role}</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Connected Workspaces */}
                    <div className="border-t border-slate-150 pt-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-base font-bold text-slate-900 font-sans">Connected Workspaces</h3>
                            <Link to="/workspaces" className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5">
                                Manage <ChevronRight className="h-3 w-3" />
                            </Link>
                        </div>

                        {loading ? (
                            <div className="flex justify-center p-4">
                                <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                            </div>
                        ) : workspaces.length === 0 ? (
                            <p className="text-sm text-slate-400 italic">No connected workspaces found.</p>
                        ) : (
                            <div className="grid gap-3 sm:grid-cols-2">
                                {workspaces.map((proj) => (
                                    <div
                                        key={proj.id}
                                        className="flex items-center gap-3 p-3.5 rounded-2xl border border-slate-100 bg-slate-50 hover:bg-slate-50/50 transition"
                                    >
                                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-500">
                                            <Briefcase className="h-4 w-4" />
                                        </div>
                                        <div className="text-sm min-w-0">
                                            <p className="font-bold text-slate-800 truncate">{proj.name}</p>
                                            <p className="text-xs text-slate-400">Project Workspace ID</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
