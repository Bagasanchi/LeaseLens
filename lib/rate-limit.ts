// Per-user limit for AI contract reviews.
//
// Two layers:
// 1. Supabase function claim_contract_review() (supabase/migrations/202612130001_contract_review_rate_limit.sql)
//    counts reviews in the database, so the limit holds across all serverless instances.
// 2. If that function is not installed yet, an in-memory limit per server instance is used instead.
//    It is weaker (each instance counts separately) but still stops one user looping requests.

export const REVIEW_LIMITS = { perWindow: 5, windowMinutes: 10, perDay: 20 } as const;

type Verdict = { allowed: true } | { allowed: false; retryAfterSeconds: number };

const memory = new Map<string, number[]>();

export function claimInMemory(userId: string, now = Date.now(), limits = REVIEW_LIMITS): Verdict {
  const day = 24 * 3600_000;
  const windowMs = limits.windowMinutes * 60_000;
  const recent = (memory.get(userId) || []).filter((t) => t > now - day);
  const inWindow = recent.filter((t) => t > now - windowMs);
  if (inWindow.length >= limits.perWindow) {
    return { allowed: false, retryAfterSeconds: Math.ceil((inWindow[0] + windowMs - now) / 1000) };
  }
  if (recent.length >= limits.perDay) {
    return { allowed: false, retryAfterSeconds: Math.ceil((recent[0] + day - now) / 1000) };
  }
  recent.push(now);
  memory.set(userId, recent);
  if (memory.size > 5000) {
    for (const [id, times] of memory) if (!times.some((t) => t > now - day)) memory.delete(id);
  }
  return { allowed: true };
}

export function resetInMemoryLimits() { memory.clear(); }

/** Claims one review for the signed-in user. Uses the database limit when available. */
export async function claimContractReview(userId: string, token: string): Promise<Verdict> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    try {
      const res = await fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/claim_contract_review", {
        method: "POST",
        headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(10000),
        cache: "no-store",
      });
      if (res.ok) {
        const body = await res.json().catch(() => null);
        if (body && body.allowed === true) return { allowed: true };
        if (body && body.allowed === false) {
          return { allowed: false, retryAfterSeconds: Math.max(1, Number(body.retry_after_seconds) || 60) };
        }
      }
      // PGRST202 / 404: the migration is not applied yet. Any other error: fall back too,
      // so a database hiccup doesn't remove the limit entirely.
    } catch { /* fall through to the in-memory limit */ }
  }
  return claimInMemory(userId);
}
