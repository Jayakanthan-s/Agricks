import React, { useEffect } from "react";
import { createBrowserRouter, RouterProvider, Outlet, Navigate, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Navbar } from "./components/Navbar";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Materials } from "./pages/Materials";
import { Casting } from "./pages/Casting";
import { Bricks } from "./pages/Bricks";
import { BrickDetails } from "./pages/BrickDetails";
import { Reports } from "./pages/Reports";
import { Batches } from "./pages/Batches";
import { Invite } from "./pages/Invite";
import { Workspaces } from "./pages/Workspaces";
import { Profile } from "./pages/Profile";
import { Settings } from "./pages/Settings";
import { ResetPassword } from "./pages/ResetPassword";
import { AuditLog } from "./pages/AuditLog";
import { Chat } from "./pages/Chat";
import { SocketProvider } from "./context/SocketContext";
import { NotificationProvider } from "./context/NotificationContext";
import { ToastContainer } from "./components/ToastContainer";

// Instantiate Query Client for React Query caching
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: false,
    },
  },
});

// Protected Route wrapper to require login
const ProtectedLayout: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated && user) {
      const pendingInvite = localStorage.getItem("pending_invite_code");
      if (pendingInvite) {
        localStorage.removeItem("pending_invite_code");
        navigate(`/invite/${pendingInvite}`);
      }
    }
  }, [isAuthenticated, user, navigate]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#edf1f6] text-slate-500">
        <div className="flex flex-col items-center gap-2">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
          <span className="text-xs font-semibold">Verifying session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-[#edf1f6] text-slate-900 relative">
      <Navbar />
      <main className="px-4 sm:px-6 lg:px-8 py-8 relative z-10">
        <Outlet />
      </main>
    </div>
  );
};

const AuthRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return null;

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

const RootLayout = () => {
  return (
    <AuthProvider>
      <SocketProvider>
        <NotificationProvider>
          <ToastContainer />
          <Outlet />
        </NotificationProvider>
      </SocketProvider>
    </AuthProvider>
  );
};

const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      {
        path: "login",
        element: (
          <AuthRoute>
            <Login />
          </AuthRoute>
        )
      },
      {
        path: "invite/:inviteCode",
        element: <Invite />
      },
      {
        path: "reset-password",
        element: <ResetPassword />
      },
      {
        element: <ProtectedLayout />,
        children: [
          { path: "", element: <Dashboard /> },
          { path: "materials", element: <Materials /> },
          { path: "casting", element: <Casting /> },
          { path: "bricks", element: <Bricks /> },
          { path: "bricks/:id", element: <BrickDetails /> },
          { path: "reports", element: <Reports /> },
          { path: "batches", element: <Batches /> },
          { path: "chat", element: <Chat /> },
          { path: "workspaces", element: <Workspaces /> },
          { path: "workspaces/:id/activity", element: <AuditLog /> },
          { path: "profile", element: <Profile /> },
          { path: "settings", element: <Settings /> },
        ]
      },
      {
        path: "*",
        element: <Navigate to="/" replace />
      }
    ]
  }
]);

function App() {
  useEffect(() => {
    document.documentElement.classList.add("light");
    localStorage.setItem("theme", "light");
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

export default App;
