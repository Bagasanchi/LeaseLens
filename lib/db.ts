// Server-side Supabase access for API routes.
// userDb acts as the signed-in user, so the database's row rules and role
// checks apply. serverDb uses the secret key and is only for saving AI reviews.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const noSession = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

export function userDb(token: string): SupabaseClient {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: noSession,
  });
}

/** Secret-key client, or null when the server has no secret key configured. */
export function serverDb(): SupabaseClient | null {
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!process.env.SUPABASE_URL || !key) return null;
  return createClient(process.env.SUPABASE_URL, key, { auth: noSession });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

const noStore = { "Cache-Control": "private, no-store" };
export const jsonResponse = (body: unknown, status = 200) => Response.json(body, { status, headers: noStore });

/** Turns a database error from the review functions into an API response. */
export function dbErrorResponse(error: { code?: string; message?: string } | null): Response {
  const message = error?.message || "";
  switch (error?.code) {
    case "42501": return jsonResponse({ error: "Эрх хүрэлцэхгүй байна. / You don't have access to this." }, 403);
    case "P0002": return jsonResponse({ error: message || "Олдсонгүй. / Not found." }, 404);
    case "P0409": return jsonResponse({ error: message || "Conflict" }, 409);
    case "22023": return jsonResponse({ error: message || "Invalid input" }, 400);
    case "23505": return jsonResponse({ error: "Аль хэдийн бүртгэлтэй байна. / Already registered." }, 409);
    case "22P02": return jsonResponse({ error: "Олдсонгүй. / Not found." }, 404);
    default: return jsonResponse({ error: "Өгөгдлийн сан түр боломжгүй. / The database is unavailable. Try again." }, 503);
  }
}
