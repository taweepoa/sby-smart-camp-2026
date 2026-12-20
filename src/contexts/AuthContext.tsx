import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { apiFetch } from "../lib/api";
import type { AuthConfig, AuthUser, StudentInfo } from "../types/app";

interface AuthContextValue {
  user: AuthUser | null;
  authConfig: AuthConfig;
  loading: boolean;
  loginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  refreshAuth: () => Promise<void>;
  signInWithGoogleCredential: (credential: string) => Promise<AuthUser>;
  devLogin: (email: string, name?: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  updateBoundStudent: (student: StudentInfo) => void;
  authError: string | null;
  clearAuthError: () => void;
}

const defaultAuthConfig: AuthConfig = {
  schoolDomain: "sby.ac.th",
  googleClientId: "",
  oauthRedirectEnabled: false,
  devAuthEnabled: false,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfig>(defaultAuthConfig);
  const [loading, setLoading] = useState(true);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiFetch<{
        authenticated: boolean;
        user: AuthUser | null;
        authConfig: AuthConfig;
      }>("/api/auth/me");
      setUser(data.user);
      setAuthConfig(data.authConfig);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("authError");
    if (err) {
      if (err === "oauth_not_configured") {
        setAuthError("ยังไม่ได้ตั้งค่า Google OAuth Secret บนเซิร์ฟเวอร์");
      } else if (err === "invalid_state") {
        setAuthError("เซสชันการเข้าสู่ระบบหมดอายุ กรุณาลองใหม่อีกครั้ง");
      } else {
        setAuthError(decodeURIComponent(err));
      }
      setLoginModalOpen(true);
      params.delete("authError");
      const nextUrl =
        window.location.pathname + (params.toString() ? `?${params.toString()}` : "") + window.location.hash;
      window.history.replaceState({}, "", nextUrl);
    }
    void refreshAuth();
  }, [refreshAuth]);

  const signInWithGoogleCredential = useCallback(async (credential: string) => {
    setAuthError(null);
    const data = await apiFetch<{ user: AuthUser }>("/api/auth/google/credential", {
      method: "POST",
      body: JSON.stringify({ credential }),
    });
    setUser(data.user);
    setLoginModalOpen(false);
    return data.user;
  }, []);

  const devLogin = useCallback(async (email: string, name?: string) => {
    setAuthError(null);
    const data = await apiFetch<{ user: AuthUser }>("/api/auth/dev-login", {
      method: "POST",
      body: JSON.stringify({ email, name }),
    });
    setUser(data.user);
    setLoginModalOpen(false);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
  }, []);

  const updateBoundStudent = useCallback((student: StudentInfo) => {
    setUser((prev) => (prev ? { ...prev, student, needsBinding: false } : prev));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authConfig,
        loading,
        loginModalOpen,
        openLoginModal: () => setLoginModalOpen(true),
        closeLoginModal: () => setLoginModalOpen(false),
        refreshAuth,
        signInWithGoogleCredential,
        devLogin,
        logout,
        updateBoundStudent,
        authError,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
