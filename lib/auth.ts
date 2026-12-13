// Server-side sign-in and role checks for API routes.
// The browser sends the Supabase access token as "Authorization: Bearer <token>".
// Roles come from app_metadata, which only the Supabase dashboard or a service
// key can set, so a signed-in user cannot give themselves a role.

export type Role = "admin" | "lawyer";

export type AuthedUser = { id: string; email: string | null; roles: string[] };
export type AuthOk = { ok: true; user: AuthedUser; token: string };
export type AuthFail = { ok: false; response: Response };

const json = (body: object, status: number) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export function bearerToken(req: Request): string | null {
  return /^Bearer (\S+)$/i.exec(req.headers.get("authorization") || "")?.[1] ?? null;
}

export function rolesOf(appMetadata: unknown): string[] {
  const meta = (appMetadata && typeof appMetadata === "object" ? appMetadata : {}) as Record<string, unknown>;
  const list = Array.isArray(meta.roles) ? meta.roles : [];
  const one = typeof meta.role === "string" ? [meta.role] : [];
  return [...one, ...list].filter((r): r is string => typeof r === "string");
}

/**
 * Checks the request's Supabase session. With `roles`, the user must hold at
 * least one of them. Returns the user, or a 401/403/503 response to send back.
 */
export async function requireUser(req: Request, roles?: Role[]): Promise<AuthOk | AuthFail> {
  const token = bearerToken(req);
  if (!token) return { ok: false, response: json({ error: "Нэвтэрнэ үү. / Please sign in." }, 401) };
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { ok: false, response: json({ error: "Sign-in is not configured on this server." }, 503) };

  let res: Response;
  try {
    res = await fetch(url.replace(/\/$/, "") + "/auth/v1/user", {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
  } catch {
    return { ok: false, response: json({ error: "Sign-in check is unavailable. Try again." }, 503) };
  }
  if (res.status >= 500) return { ok: false, response: json({ error: "Sign-in check is unavailable. Try again." }, 503) };
  const body = res.ok ? await res.json().catch(() => null) : null;
  if (!body || typeof body.id !== "string") {
    return { ok: false, response: json({ error: "Нэвтрэх хугацаа дууссан. Дахин нэвтэрнэ үү. / Session expired. Sign in again." }, 401) };
  }

  const user: AuthedUser = { id: body.id, email: typeof body.email === "string" ? body.email : null, roles: rolesOf(body.app_metadata) };
  if (roles && !roles.some((r) => user.roles.includes(r))) {
    return { ok: false, response: json({ error: "Эрх хүрэлцэхгүй байна. / You don't have access to this." }, 403) };
  }
  return { ok: true, user, token };
}
