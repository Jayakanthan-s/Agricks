import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../hooks/useApi";
import { Shield, Users, Lock, LogIn, AlertCircle, KeyRound, CheckCircle2 } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";

export const Login: React.FC = () => {
  const { login } = useAuth();
  const [role, setRole] = useState<"Admin" | "Research Team">("Research Team");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Forgot password states
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [resetLink, setResetLink] = useState<string | null>(null);

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) {
      setForgotError("Email address is required.");
      return;
    }

    setForgotLoading(true);
    setForgotError(null);
    setForgotSuccess(null);
    setResetLink(null);

    try {
      const res = await api.post("/auth/forgot-password", {
        email: forgotEmail.trim()
      });
      if (res.data.success) {
        setForgotSuccess("Simulated reset link verification sent!");
        setResetLink(`${window.location.origin}/reset-password?token=${res.data.token}`);
      }
    } catch (err: any) {
      console.error(err);
      setForgotError(err.response?.data?.message || "Failed to request password reset.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await api.post("/auth/login", {
        username,
        password,
        role,
      });
      const { user, token } = response.data;
      login(user, token);
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Something went wrong. Please check your network."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleCredentialResponse = async (response: any) => {
    setError(null);
    setLoading(true);

    try {
      const res = await api.post("/auth/google", {
        credentialToken: response.credential,
      });
      const { user, token } = res.data;
      login(user, token);
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Failed to sign in with Google."
      );
      setLoading(false);
    }
  };

  React.useEffect(() => {
    const initializeGoogleSignIn = () => {
      const g = (window as any).google;
      if (g && document.getElementById("google-signin-btn")) {
        g.accounts.id.initialize({
          client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID || "467998336732-nhn36sov74s7f8smjd881eld1cub6jqu.apps.googleusercontent.com",
          callback: handleGoogleCredentialResponse,
        });
        g.accounts.id.renderButton(
          document.getElementById("google-signin-btn"),
          {
            theme: "outline",
            size: "large",
            text: "continue_with",
            shape: "rectangular",
            logo_alignment: "left",
            width: "380"
          }
        );
      }
    };

    const timer = setTimeout(() => {
      initializeGoogleSignIn();
    }, 1000);

    return () => clearTimeout(timer);
  }, []);



  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4">
      {/* Background glow */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 via-transparent to-purple-500/5 pointer-events-none" />

      <div className="w-full max-w-md relative z-10 animate-fade-in-up">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-xl shadow-slate-200/60">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center mb-8">
            <div className="flex items-center justify-center mb-6">
              <img
                src="/logo.png"
                alt="Logo"
                className="h-16 w-auto object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                  const fallback = document.getElementById("brand-fallback-login");
                  if (fallback) fallback.style.display = "block";
                }}
              />
              <h2 id="brand-fallback-login" className="text-2xl font-bold tracking-tight text-slate-800" style={{ display: "none" }}>
                CONSOLE
              </h2>
            </div>
            <p className="text-sm text-slate-550 mt-1.5 font-sans">
              Sustainable Brick Research Monitoring System
            </p>
          </div>

          {/* Role Selector */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 border border-slate-200 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setRole("Research Team");
              }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-semibold tracking-wider transition-all duration-200 
                ${role === "Research Team"
                  ? "bg-blue-500 text-white shadow-md shadow-blue-500/20"
                  : "text-slate-550 hover:text-slate-800 hover:bg-white"}`}
            >
              <Users className="h-3.5 w-3.5" />
              RESEARCH TEAM
            </button>
            <button
              type="button"
              onClick={() => {
                setRole("Admin");
              }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-semibold tracking-wider transition-all duration-200 
                ${role === "Admin"
                  ? "bg-blue-500 text-white shadow-md shadow-blue-500/20"
                  : "text-slate-550 hover:text-slate-800 hover:bg-white"}`}
            >
              <Shield className="h-3.5 w-3.5" />
              ADMIN
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-600 p-3.5 rounded-xl text-sm mb-5 animate-fade-in animate-pulse">
              <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}



          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Username"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={role === "Admin" ? "admin" : "researcher"}
              icon={<Users className="h-4 w-4" />}
            />

            <Input
              label="Password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              icon={<Lock className="h-4 w-4" />}
            />

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(true);
                  setForgotEmail("");
                  setForgotError(null);
                  setForgotSuccess(null);
                  setResetLink(null);
                }}
                className="text-xs font-semibold text-blue-500 hover:text-blue-600 transition focus:outline-none"
              >
                Forgot Password?
              </button>
            </div>

            <Button
              type="submit"
              loading={loading}
              className="w-full relative z-10"
              size="lg"
              icon={!loading ? <LogIn className="h-4 w-4" /> : undefined}
            >
              {loading ? "Authenticating..." : "Sign In"}
            </Button>
          </form>

          {role === "Research Team" && (
            <>
              {/* Divider */}
              <div className="relative flex items-center justify-center my-6">
                <div className="absolute inset-y-1/2 w-full border-t border-slate-200"></div>
                <span className="relative bg-white px-4 text-xs font-semibold text-slate-400 uppercase tracking-widest font-sans">or</span>
              </div>

              {/* Google SSO Login Button */}
              <div className="flex flex-col gap-3 items-center justify-center w-full">
                <div id="google-signin-btn" className="flex justify-center w-full" />
              </div>
            </>
          )}

        </div>

        {/* Footer */}
        <p className="text-center text-[10px] text-slate-400 mt-6 tracking-wider uppercase">
          Research Platform v1.0
        </p>
      </div>

      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm animate-fade-in animate-fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-8 shadow-2xl">
            <div className="flex flex-col items-center text-center mb-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-500 border border-slate-100 mb-3">
                <KeyRound className="h-5 w-5" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 font-sans">Forgot Password?</h3>
              <p className="text-xs text-slate-400 mt-1">
                Enter your email address to simulate a verification link reset.
              </p>
            </div>

            {forgotSuccess ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-100 p-3.5 text-xs text-emerald-700 font-semibold leading-relaxed">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    {forgotSuccess}
                  </div>
                </div>

                {resetLink && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 font-sans">Simulated Mail Reset Link</p>
                    <a
                      href={resetLink}
                      onClick={() => setShowForgotModal(false)}
                      className="block text-xs font-semibold text-blue-650 hover:text-blue-750 underline break-all"
                    >
                      {resetLink}
                    </a>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="w-full rounded-xl bg-slate-105 hover:bg-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                <div>
                  <label htmlFor="forgot-email" className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                    Email Address
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 transition"
                    placeholder="e.g. researcher@agricks.com"
                  />
                </div>

                {forgotError && (
                  <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-100 p-3 text-xs font-semibold text-rose-600">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {forgotError}
                  </div>
                )}

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="w-1/3 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-550 hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="flex-1 flex justify-center items-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-blue-700 transition disabled:opacity-50"
                  >
                    {forgotLoading ? "Requesting..." : "Send Link"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
