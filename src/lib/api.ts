import { readStore, writeStore } from "./storage";

// Talks to the aoudit backend's platform-level routes:
//   /api/affiliates/*      — the affiliate's own portal
//   /api/platform-admin/*  — programme administration
//   /api/managers/*        — the Affiliate Programme Manager
// Neither is tenant-scoped, so no X-Tenant-Subdomain header is sent.

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || "http://localhost:8080/api";

export type Role = "affiliate" | "admin" | "manager";
const TOKEN_KEY: Record<Role, string> = { affiliate: "affiliateToken", admin: "platformAdminToken", manager: "managerToken" };

export const getToken = (role: Role) => readStore(TOKEN_KEY[role]);
export const setToken = (role: Role, token: string | null) => writeStore(TOKEN_KEY[role], token);

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

// Called when a token is rejected so the app can drop back to sign-in.
let onUnauthorized: (role: Role) => void = () => {};
export const setUnauthorizedHandler = (fn: (role: Role) => void) => {
  onUnauthorized = fn;
};

export async function api<T>(
  role: Role,
  path: string,
  { method = "GET", body }: { method?: string; body?: unknown } = {}
): Promise<T> {
  const token = getToken(role);
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) {
      setToken(role, null);
      onUnauthorized(role);
    }
    throw new ApiError(data?.message || "Something went wrong, please try again.", res.status);
  }
  return data as T;
}
