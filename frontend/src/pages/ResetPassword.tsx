import React, { useState } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { api } from "../hooks/useApi";
import { CheckCircle2, AlertCircle, ArrowLeft, Flame, Eye, EyeOff } from "lucide-react";
import { Button } from "../components/ui/Button";

export const ResetPassword: React.FC = () => {
    const [searchParams] = useSearchParams();
    const token = searchParams.get("token");
    const navigate = useNavigate();

    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPass, setShowPass] = useState(false);
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!token) {
            setError("Reset token is missing from the URL.");
            return;
        }
        if (!newPassword || !confirmPassword) {
            setError("Please fill in all password fields.");
            return;
        }
        if (newPassword !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }
        if (newPassword.length < 6) {
            setError("Password must be at least 6 characters.");
            return;
        }

        setLoading(true);
        setError(null);
        setSuccess(null);

        try {
            const res = await api.post("/auth/reset-password", {
                token,
                newPassword
            });

            if (res.data.success) {
                setSuccess("Password has been reset successfully! You can now log in with your new password.");
                setNewPassword("");
                setConfirmPassword("");
                setTimeout(() => {
                    navigate("/login");
                }, 3000);
            }
        } catch (err: any) {
            console.error(err);
            setError(err.response?.data?.message || "Failed to reset password. The link may have expired.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 via-transparent to-purple-500/5 pointer-events-none" />

            <div className="w-full max-w-md relative z-10 animate-fade-in-up">
                <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-xl shadow-slate-200/60">

                    <div className="flex flex-col items-center text-center mb-8">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-500 border border-blue-500/30 mb-4">
                            <Flame className="h-7 w-7" />
                        </div>
                        <h2 className="text-2xl font-bold tracking-tight text-slate-800">
                            Reset Password
                        </h2>
                        <p className="text-sm text-slate-550 mt-1.5 font-sans">
                            Enter your new credentials details to regain access.
                        </p>
                    </div>

                    {!token ? (
                        <div className="space-y-4">
                            <div className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 text-rose-600 p-4 rounded-xl text-xs font-semibold leading-relaxed">
                                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                                <div>
                                    No password reset token was detected in the web page URL. Please check the simulated terminal reset link again.
                                </div>
                            </div>
                            <Link
                                to="/login"
                                className="flex items-center justify-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 mt-4"
                            >
                                <ArrowLeft className="h-3 w-3" /> Back to Login
                            </Link>
                        </div>
                    ) : success ? (
                        <div className="space-y-4">
                            <div className="flex items-start gap-2.5 bg-emerald-50 border border-emerald-250 text-emerald-700 p-4 rounded-xl text-xs font-semibold leading-relaxed">
                                <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" />
                                <div>{success}</div>
                            </div>
                            <Link
                                to="/login"
                                className="w-full flex justify-center items-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-blue-700 transition"
                            >
                                Go to Login Now
                            </Link>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            {error && (
                                <div className="flex items-start gap-2.5 bg-rose-50 border border-rose-250 text-rose-650 p-3 rounded-xl text-xs font-semibold">
                                    <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                                    <span>{error}</span>
                                </div>
                            )}

                            <div>
                                <label htmlFor="new-reset-pass" className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                                    New Password
                                </label>
                                <div className="relative mt-2">
                                    <input
                                        id="new-reset-pass"
                                        type={showPass ? "text" : "password"}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        className="block w-full rounded-xl border border-slate-200 bg-white pl-4 pr-10 py-2.5 text-sm text-slate-805 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-350 transition animate-fade-in"
                                        placeholder="At least 6 characters"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPass(!showPass)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                                    >
                                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label htmlFor="confirm-reset-pass" className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                                    Confirm New Password
                                </label>
                                <input
                                    id="confirm-reset-pass"
                                    type="password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-805 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-350 transition animate-fade-in"
                                    placeholder="Re-enter password to verify"
                                />
                            </div>

                            <Button
                                type="submit"
                                loading={loading}
                                className="w-full"
                                size="lg"
                            >
                                Reset Password
                            </Button>

                            <div className="flex justify-center pt-2">
                                <Link
                                    to="/login"
                                    className="flex items-center gap-1 text-xs font-bold text-slate-450 hover:text-slate-600 transition"
                                >
                                    <ArrowLeft className="h-3 w-3" /> Back to Login
                                </Link>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};
