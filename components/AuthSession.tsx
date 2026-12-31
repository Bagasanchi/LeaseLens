"use client";
import { createContext, useCallback, useContext } from "react";
import { getBrowserClient } from "@/lib/supabase-browser";

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;
type Config = { url?: string; publicKey?: string; demo?: Fetcher };
const AuthConfig = createContext<Config>({});

/** Makes the Supabase settings available to client pages that call protected API routes. */
export function AuthSession({ url, publicKey, children }: Config & { children: React.ReactNode }) {
  return <AuthConfig.Provider value={{ url, publicKey }}>{children}</AuthConfig.Provider>;
}

/** For /demo only: replaces the API with sample data and keeps links inside /demo. */
export function DemoSession({ fetcher, children }: { fetcher: Fetcher; children: React.ReactNode }) {
  return <AuthConfig.Provider value={{ demo: fetcher }}>{children}</AuthConfig.Provider>;
}

/** Path prefix for links between staff pages: "/demo" in the demo, otherwise "". */
export const useBasePath = () => (useContext(AuthConfig).demo ? "/demo" : "");

/** fetch() that adds the signed-in user's access token, when there is one. */
export function useAuthFetch() {
  const { url, publicKey, demo } = useContext(AuthConfig);
  return useCallback(async (input: string, init: RequestInit = {}) => {
    if (demo) return demo(input, init);
    const client = url && publicKey ? getBrowserClient(url, publicKey) : null;
    const token = client ? (await client.auth.getSession()).data.session?.access_token : undefined;
    const headers = new Headers(init.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(input, { ...init, headers });
  }, [url, publicKey, demo]);
}

/** A short message for 401/403 answers from protected routes, or null. */
export function accessMessage(status: number): string | null {
  if (status === 401) return "Нэвтэрнэ үү (/me). / Please sign in at /me.";
  if (status === 403) return "Энэ хуудас танд нээлттэй биш, эсвэл хоёр шаттай баталгаажуулалт шаардлагатай (/me). / You don't have access to this page, or two-step verification is required (/me).";
  return null;
}
