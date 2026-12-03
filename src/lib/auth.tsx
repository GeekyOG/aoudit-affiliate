import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { api, getToken, Role, setToken, setUnauthorizedHandler } from "./api";
import type { Affiliate, Manager } from "./types";

// Independent sessions — an affiliate partner, a platform admin and a
// Programme Manager — so the same browser can hold any of them without one
// signing another out.

interface Admin {
  id: number;
  name: string;
  email: string;
}

interface AuthState {
  affiliate: Affiliate | null;
  admin: Admin | null;
  manager: Manager | null;
  ready: boolean;
  signIn: (role: Role, token: string) => Promise<void>;
  signOut: (role: Role) => void;
  refreshAffiliate: () => Promise<void>;
  refreshManager: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [affiliate, setAffiliate] = useState<Affiliate | null>(null);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [manager, setManager] = useState<Manager | null>(null);
  const [ready, setReady] = useState(false);

  const load = useCallback(async (role: Role) => {
    if (!getToken(role)) return;
    try {
      if (role === "affiliate") setAffiliate((await api<{ affiliate: Affiliate }>(role, "/affiliates/me")).affiliate);
      else if (role === "manager") setManager((await api<{ manager: Manager }>(role, "/managers/me")).manager);
      else setAdmin((await api<{ admin: Admin }>(role, "/platform-admin/me")).admin);
    } catch {
      /* token rejected — handled by setUnauthorizedHandler */
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((role) => (role === "affiliate" ? setAffiliate(null) : role === "manager" ? setManager(null) : setAdmin(null)));
    Promise.all([load("affiliate"), load("admin"), load("manager")]).finally(() => setReady(true));
  }, [load]);

  const signIn = useCallback(
    async (role: Role, token: string) => {
      setToken(role, token);
      await load(role);
    },
    [load]
  );

  const signOut = useCallback((role: Role) => {
    setToken(role, null);
    if (role === "affiliate") setAffiliate(null);
    else if (role === "manager") setManager(null);
    else setAdmin(null);
  }, []);

  const refreshAffiliate = useCallback(() => load("affiliate"), [load]);
  const refreshManager = useCallback(() => load("manager"), [load]);

  return (
    <AuthContext.Provider value={{ affiliate, admin, manager, ready, signIn, signOut, refreshAffiliate, refreshManager }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}
