import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../hooks/useApi";
import { User, Lock, CheckCircle2, AlertCircle, HelpCircle, Eye, EyeOff } from "lucide-react";

const panelClass = "rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_45px_rgba(148,163,184,0.12)] p-8";

export const Settings: React.FC = () => {
    const { user, login } = useAuth();

    // Profile Settings state
    const [username, setUsername] = useState("");
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
    const [profileError, setProfileError] = useState<string | null>(null);

    // Password settings state
    const [showChangeForm, setShowChangeForm] = useState(false);
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [passLoading, setPassLoading] = useState(false);
    const [passSuccess, setPassSuccess] = useState<string | null>(null);
    const [passError, setPassError] = useState<string | null>(null);

    // Password visibility
    const [showPass, setShowPass] = useState(false);

    if (!user) return null;

    const isGoogleUser = user.email.endsWith("@gmail.com");
    const hasPassword = !!user.hasPassword;

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();

        setProfileLoading(true);
        setProfileSuccess(null);
        setProfileError(null);

        try {
            const formData = new FormData();
            formData.append("userId", user.id);
            formData.append("username", username.trim());
            if (avatarFile) {
                formData.append("avatar", avatarFile);
            }

            const res = await api.put("/auth/profile", formData, {
                headers: {
                    "Content-Type": "multipart/form-data",
                }
            });

            if (res.data.success) {
                setProfileSuccess(res.data.message || "Profile updated successfully!");

                // Sync context user structure
                const savedToken = localStorage.getItem("agricks_token") || "";
                const updatedUser = {
                    ...user,
                    username: res.data.user.username,
                    avatar: res.data.user.avatar,
                    hasPassword: res.data.user.hasPassword
                };
                login(updatedUser, savedToken);
                setAvatarFile(null);
                setAvatarPreview(null);
            }
        } catch (err: any) {
            console.error(err);
            setProfileError(err.response?.data?.message || "Failed to update profile");
        } finally {
            setProfileLoading(false);
        }
    };

    const handleUpdatePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (hasPassword && !currentPassword) {
            setPassError("Current password is required to change password");
            return;
        }
        if (!newPassword || !confirmPassword) {
            setPassError("All password fields are required");
            return;
        }
        if (newPassword !== confirmPassword) {
            setPassError("New passwords do not match");
            return;
        }
        if (newPassword.length < 6) {
            setPassError("New password must be at least 6 characters long");
            return;
        }

        setPassLoading(true);
        setPassSuccess(null);
        setPassError(null);

        try {
            const res = await api.put("/auth/password", {
                userId: user.id,
                currentPassword: hasPassword ? currentPassword : "",
                newPassword,
            });

            if (res.data.success) {
                setPassSuccess(hasPassword ? "Password updated successfully!" : "Password created successfully!");
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
                setShowChangeForm(false);

                // Update context
                const savedToken = localStorage.getItem("agricks_token") || "";
                const updatedUser = {
                    ...user,
                    hasPassword: true
                };
                login(updatedUser, savedToken);
            }
        } catch (err: any) {
            console.error(err);
            setPassError(err.response?.data?.message || "Failed to update password");
        } finally {
            setPassLoading(false);
        }
    };

    return (
        <div className="mx-auto max-w-4xl space-y-8">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 font-sans">
                    Account Settings
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                    Manage your console credentials, update your login nickname, and secure your password.
                </p>
            </div>

            <div className="max-w-2xl mx-auto">
                {/* Unified Account form */}
                <div className={panelClass}>
                    <div className="flex items-center gap-2 mb-6">
                        <User className="h-5 w-5 text-blue-500" />
                        <h2 className="text-lg font-bold text-slate-900 font-sans">Profile Details</h2>
                    </div>

                    <form onSubmit={handleUpdateProfile} className="space-y-6">
                        {/* Avatar Upload */}
                        <div className="flex items-center gap-5">
                            <div className="h-16 w-16 overflow-hidden rounded-full border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0 shadow-sm relative group cursor-pointer" onClick={() => document.getElementById("avatar-upload")?.click()}>
                                {avatarPreview ? (
                                    <img src={avatarPreview} alt="Preview" className="h-full w-full object-cover" />
                                ) : user.avatar ? (
                                    <img src={user.avatar} alt="Current Avatar" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                                ) : (
                                    <span className="text-xl font-bold text-slate-400 font-sans">
                                        {username ? username.charAt(0).toUpperCase() : "U"}
                                    </span>
                                )}
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <span className="text-[10px] text-white font-semibold uppercase tracking-wider">Change</span>
                                </div>
                            </div>
                            <div className="flex-1">
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                                    Profile Picture
                                </label>
                                <input
                                    type="file"
                                    id="avatar-upload"
                                    accept="image/*"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                            setAvatarFile(file);
                                            setAvatarPreview(URL.createObjectURL(file));
                                        }
                                    }}
                                    className="hidden"
                                />
                                <div className="flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => document.getElementById("avatar-upload")?.click()}
                                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition shadow-sm"
                                    >
                                        Choose File
                                    </button>
                                    {(avatarPreview || avatarFile) && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setAvatarFile(null);
                                                setAvatarPreview(null);
                                            }}
                                            className="rounded-xl px-3 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-50 transition"
                                        >
                                            Remove Preview
                                        </button>
                                    )}
                                </div>
                                <p className="text-[10px] text-slate-400 mt-2">JPG, PNG, or WebP. Max 5MB.</p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label htmlFor="user-email" className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                                    Email Address
                                </label>
                                <input
                                    id="user-email"
                                    type="text"
                                    disabled
                                    value={user.email}
                                    className="mt-2 block w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-400 cursor-not-allowed"
                                />
                            </div>

                            <div>
                                <label htmlFor="username-input" className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                                    Username
                                </label>
                                <input
                                    id="username-input"
                                    type="text"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 transition placeholder:text-slate-300"
                                    placeholder={user.username || "Enter new username"}
                                />
                            </div>
                            {profileSuccess && (
                                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-xs font-semibold text-emerald-600 mt-4">
                                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                                    {profileSuccess}
                                </div>
                            )}

                            {profileError && (
                                <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-100 p-3 text-xs font-semibold text-rose-600 mt-4">
                                    <AlertCircle className="h-4 w-4 shrink-0" />
                                    {profileError}
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={profileLoading}
                                className="w-full flex justify-center items-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-blue-700 transition disabled:opacity-50 mt-4"
                            >
                                {profileLoading ? "Saving Changes..." : "Save Profile"}
                            </button>
                        </div>
                    </form>

                    <div className="h-px bg-slate-100 my-8" />

                    {/* Password form */}
                    <div className="flex items-center gap-2 mb-6">
                        <Lock className="h-5 w-5 text-blue-500" />
                        <h2 className="text-lg font-bold text-slate-900 font-sans">Update Password</h2>
                    </div>

                    {isGoogleUser && !hasPassword && !showChangeForm ? (
                        <div className="flex flex-col items-center justify-center h-48 text-center px-4">
                            <div className="h-10 w-10 flex items-center justify-center rounded-full bg-slate-50 text-slate-400 mb-3 border border-slate-200">
                                <Lock className="h-5 w-5" />
                            </div>
                            <p className="text-sm font-bold text-slate-600 font-sans">Synced with Google Sign-In</p>
                            <p className="mt-1.5 text-xs text-slate-400">
                                Your account is authenticated via Google. Password updates can be managed through Google Account Settings, or set a local password below to enable password logins.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowChangeForm(true);
                                }}
                                className="mt-4 text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline"
                            >
                                Create Local Password
                            </button>
                        </div>
                    ) : (
                        <div>
                            {hasPassword && !showChangeForm ? (
                                <div className="space-y-6">
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                                            Current Password
                                        </label>
                                        <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-550">
                                            <span>••••••••••••</span>
                                            <span className="text-[10px] font-bold text-slate-400 bg-slate-200 px-2 py-0.5 rounded uppercase tracking-wider">created</span>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setShowChangeForm(true)}
                                        className="w-full flex justify-center items-center rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition"
                                    >
                                        Change Password
                                    </button>
                                </div>
                            ) : (
                                <form onSubmit={handleUpdatePassword} className="space-y-4">
                                    {!hasPassword && (
                                        <div className="flex items-start gap-2.5 rounded-xl bg-blue-50 border border-blue-100 p-4 text-xs text-blue-600 font-semibold mb-2 leading-relaxed">
                                            <HelpCircle className="h-4 w-4 shrink-0 mt-0.5" />
                                            <div>
                                                You haven't set a local password yet. Set one up below to enable direct credentials login.
                                            </div>
                                        </div>
                                    )}

                                    {hasPassword && (
                                        <div>
                                            <label htmlFor="curr-password" className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                                                Current Password
                                            </label>
                                            <input
                                                id="curr-password"
                                                type="password"
                                                value={currentPassword}
                                                onChange={(e) => setCurrentPassword(e.target.value)}
                                                className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 transition"
                                                placeholder="Enter current password"
                                            />
                                        </div>
                                    )}

                                    <div>
                                        <label htmlFor="new-password" className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                                            New Password
                                        </label>
                                        <div className="relative mt-2">
                                            <input
                                                id="new-password"
                                                type={showPass ? "text" : "password"}
                                                value={newPassword}
                                                onChange={(e) => setNewPassword(e.target.value)}
                                                className="block w-full rounded-xl border border-slate-200 bg-white pl-4 pr-10 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 transition"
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
                                        <label htmlFor="confirm-new-password" className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                                            Confirm New Password
                                        </label>
                                        <input
                                            id="confirm-new-password"
                                            type="password"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 transition"
                                            placeholder="Re-enter to confirm"
                                        />
                                    </div>

                                    {passSuccess && (
                                        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-xs font-semibold text-emerald-600">
                                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                                            {passSuccess}
                                        </div>
                                    )}

                                    {passError && (
                                        <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-100 p-3 text-xs font-semibold text-rose-600">
                                            <AlertCircle className="h-4 w-4 shrink-0" />
                                            {passError}
                                        </div>
                                    )}

                                    <div className="flex gap-2.5">
                                        {hasPassword && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowChangeForm(false);
                                                    setPassError(null);
                                                }}
                                                className="w-1/3 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition"
                                            >
                                                Cancel
                                            </button>
                                        )}
                                        <button
                                            type="submit"
                                            disabled={passLoading}
                                            className="flex-1 flex justify-center items-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-blue-700 transition disabled:opacity-50"
                                        >
                                            {passLoading ? "Processing..." : hasPassword ? "Update Password" : "Create Password"}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
