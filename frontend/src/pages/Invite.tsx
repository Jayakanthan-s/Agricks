import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../hooks/useApi";
import { Globe, Loader2, CheckCircle2, ArrowRight } from "lucide-react";
import { Button } from "../components/ui/Button";

export const Invite: React.FC = () => {
    const { inviteCode } = useParams<{ inviteCode: string }>();
    const navigate = useNavigate();
    const { user, isAuthenticated, setActiveProject } = useAuth();
    const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
    const [errorMsg, setErrorMsg] = useState("");
    const [projName, setProjName] = useState("");

    useEffect(() => {
        if (!inviteCode) {
            setStatus("error");
            setErrorMsg("Invalid invite URL");
            return;
        }

        if (!isAuthenticated) {
            // Store pending invite and redirect to login
            localStorage.setItem("pending_invite_code", inviteCode);
            setStatus("loading");
            const timer = setTimeout(() => {
                navigate("/login");
            }, 1500);
            return () => clearTimeout(timer);
        }

        const joinProject = async () => {
            try {
                const res = await api.post(`/projects/join/${inviteCode}`, {
                    userId: user?.id,
                });
                const project = res.data.project;
                setProjName(project.name);
                setStatus("success");

                const timer = setTimeout(() => {
                    setActiveProject(project.id, project.name);
                    navigate("/");
                }, 2000);
                return () => clearTimeout(timer);
            } catch (err: any) {
                setStatus("error");
                setErrorMsg(err.response?.data?.error || "Failed to join project.");
            }
        };

        joinProject();
    }, [inviteCode, isAuthenticated, user?.id, navigate, setActiveProject]);

    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
            <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-xl shadow-slate-200/50 text-center animate-fade-in-up">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-500 border border-blue-500/30 mb-6 mx-auto">
                    <Globe className="h-7 w-7 animate-pulse" />
                </div>

                {status === "loading" && (
                    <div className="space-y-4">
                        <h2 className="text-xl font-bold text-slate-800">Processing Invite</h2>
                        <p className="text-sm text-slate-500">
                            {!isAuthenticated
                                ? "Connecting to project workspace... Redirecting you to sign in."
                                : "Adding you as a member of this project..."}
                        </p>
                        <Loader2 className="h-6 w-6 animate-spin text-blue-600 mx-auto mt-2" />
                    </div>
                )}

                {status === "success" && (
                    <div className="space-y-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-green-600 mx-auto">
                            <CheckCircle2 className="h-6 w-6" />
                        </div>
                        <h2 className="text-xl font-bold text-slate-800">Success! Joined Project</h2>
                        <p className="text-sm text-slate-550">
                            You are now a member of <strong className="text-slate-700 font-semibold">{projName}</strong>.
                        </p>
                        <p className="text-xs text-slate-400">Redirecting to Dashboard...</p>
                    </div>
                )}

                {status === "error" && (
                    <div className="space-y-4">
                        <h2 className="text-xl font-bold text-red-600">Invitation Failed</h2>
                        <p className="text-sm text-slate-550">{errorMsg}</p>
                        <Button
                            onClick={() => navigate("/")}
                            className="mt-2 w-full"
                            icon={<ArrowRight className="h-4 w-4" />}
                        >
                            Go to Dashboard
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
};
