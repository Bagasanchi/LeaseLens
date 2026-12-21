import { requireUser } from "@/lib/auth";
import { dbErrorResponse, jsonResponse, userDb } from "@/lib/db";
// Pricing and the law library are still demo data until payments are built.
import { store } from "@/lib/store";

type Overdue = { sla_due_at: string; review_status: string; lease_lawyers: { full_name: string } | null };
type LawyerRow = { verified: boolean; suspended: boolean };

export async function GET(req: Request) {
  const auth = await requireUser(req, ["admin"]);
  if (!auth.ok) return auth.response;
  const db = userDb(auth.token);
  const now = new Date();
  const reports = () => db.from("lease_ai_reports").select("id", { count: "exact", head: true });
  const aiInApproved = () => db.from("lease_ai_findings")
    .select("position,lease_ai_reports!inner(review_status)", { count: "exact", head: true })
    .eq("source", "ai").eq("lease_ai_reports.review_status", "approved");

  const [waiting, inProgress, overdue, lawyers, aiTotal, aiChanged] = await Promise.all([
    reports().eq("review_status", "queued"),
    reports().eq("review_status", "in_review"),
    db.from("lease_ai_reports").select("sla_due_at,review_status,lease_lawyers(full_name)")
      .in("review_status", ["queued", "in_review"]).lt("sla_due_at", now.toISOString()).limit(1000),
    db.rpc("admin_list_lawyers"),
    aiInApproved(),
    // Edited or rejected by the lawyer: the AI got it wrong or incomplete.
    aiInApproved().in("review_state", ["edited", "rejected"]),
  ]);
  for (const r of [waiting, inProgress, overdue, lawyers, aiTotal, aiChanged]) {
    if (r.error) return dbErrorResponse(r.error);
  }

  const late = (overdue.data ?? []) as unknown as Overdue[];
  const dayAgo = now.getTime() - 24 * 3600_000;
  const byLawyer: Record<string, number> = {};
  for (const r of late) {
    const name = r.lease_lawyers?.full_name;
    if (name) byLawyer[name] = (byLawyer[name] ?? 0) + 1;
  }
  const lawyerRows = (lawyers.data ?? []) as LawyerRow[];
  const total = aiTotal.count ?? 0, changed = aiChanged.count ?? 0;

  return jsonResponse({
    queueLoad: { waiting: waiting.count ?? 0, inProgress: inProgress.count ?? 0, overdue: late.length },
    slaBreaches: {
      total: late.length,
      last24h: late.filter((r) => new Date(r.sla_due_at).getTime() > dayAgo).length,
      byLawyer,
    },
    verification: {
      pending: lawyerRows.filter((l) => !l.verified && !l.suspended).length,
      verified: lawyerRows.filter((l) => l.verified && !l.suspended).length,
      rejected: lawyerRows.filter((l) => l.suspended).length,
    },
    library: {
      laws: new Set(store.laws.map((l) => l.code)).size,
      articles: store.laws.length,
      lastUpdated: store.laws.reduce((latest, l) => (l.updatedAt > latest ? l.updatedAt : latest), new Date(0).toISOString()),
    },
    pricing: store.pricing,
    aiEditRate: { total, edited: changed, rate: total > 0 ? (changed / total) * 100 : 0 },
  });
}
