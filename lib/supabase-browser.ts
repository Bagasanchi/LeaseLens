import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// One Supabase client per page, so every component sees the same sign-in session.
let cached: { id: string; client: SupabaseClient } | undefined;

export function getBrowserClient(url: string, publishableKey: string): SupabaseClient {
  const id = url + "|" + publishableKey;
  if (!cached || cached.id !== id) cached = { id, client: createClient(url, publishableKey) };
  return cached.client;
}
