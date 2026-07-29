import React, { createContext, useContext, useState, useEffect } from "react";

export interface User {
  id: string;
  username: string;
  email: string;
  avatar?: string;
  role: string;
  activeProjectId?: string;
  activeProjectName?: string;
  hasPassword?: boolean;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: (userData: User, token: string) => void;
  logout: () => void;
  isLoading: boolean;
  activeProjectId: string | null;
  activeProjectName: string | null;
  setActiveProject: (projectId: string, projectName: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem("agricks_user");
    const savedToken = localStorage.getItem("agricks_token");
    if (savedUser && savedToken) {
      try {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        if (parsed.activeProjectId) {
          localStorage.setItem("agricks_project_id", parsed.activeProjectId);
        }
      } catch {
        // Clear corrupt data
        localStorage.removeItem("agricks_user");
        localStorage.removeItem("agricks_token");
        localStorage.removeItem("agricks_project_id");
      }
    }
    setIsLoading(false);
  }, []);

  const login = (userData: User, token: string) => {
    setUser(userData);
    localStorage.setItem("agricks_user", JSON.stringify(userData));
    localStorage.setItem("agricks_token", token);
    if (userData.activeProjectId) {
      localStorage.setItem("agricks_project_id", userData.activeProjectId);
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("agricks_user");
    localStorage.removeItem("agricks_token");
    localStorage.removeItem("agricks_project_id");
  };

  const setActiveProject = (projectId: string, projectName: string) => {
    if (user) {
      if (user.activeProjectId === projectId) {
        return;
      }
      const updatedUser = { ...user, activeProjectId: projectId, activeProjectName: projectName };
      setUser(updatedUser);
      localStorage.setItem("agricks_user", JSON.stringify(updatedUser));
      localStorage.setItem("agricks_project_id", projectId);
      window.location.reload();
    }
  };

  const activeProjectId = user?.activeProjectId || null;
  const activeProjectName = user?.activeProjectName || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        login,
        logout,
        isLoading,
        activeProjectId,
        activeProjectName,
        setActiveProject,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
