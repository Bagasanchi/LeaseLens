import { requireUser } from "@/lib/auth";
import { dbErrorResponse, jsonResponse, userDb } from "@/lib/db";
// Pricing and the law library are still demo data until payments are built.
import { store } from "@/lib/store";

type Overdue = { sla_due_at: string; review_status: string; huulchid: { full_name: string } | null };
type Recent = { created_at: string; approved_at: string | null };
type LawyerRow = { verified: boolean; suspended: boolean };

const HOUR = 3600_000;
const ubDay = (time: number) => new Date(time + 8 * HOUR).toISOString().slice(0, 10); // Ulaanbaatar, UTC+8

export async function GET(req: Request) {
  const auth = await requireUser(req, ["admin"]);
  if (!auth.ok) return auth.response;
  const db = userDb(auth.token);
  const now = new Date();
  const reports = () => db.from("geree_tailan").select("id", { count: "exact", head: true });
  const findings = (risk: string) => db.from("tailan_dugnelt")
    .select("position,geree_tailan!inner(review_status)", { count: "exact", head: true })
    .eq("risk", risk).neq("review_state", "rejected").not("geree_tailan.review_status", "is", null);
  const aiInApproved = () => db.from("tailan_dugnelt")
    .select("position,geree_tailan!inner(review_status)", { count: "exact", head: true })
    .eq("source", "ai").eq("geree_tailan.review_status", "approved");

  const [waiting, inProgress, overdue, lawyers, aiTotal, aiChanged, aiRejected,
    approved, rental, labor, high, mid, low, recent, reviewed] = await Promise.all([
    reports().eq("review_status", "queued"),
    reports().eq("review_status", "in_review"),
    db.from("geree_tailan").select("sla_due_at,review_status,huulchid(full_name)")
      .in("review_status", ["queued", "in_review"]).lt("sla_due_at", now.toISOString()).limit(1000),
    db.rpc("admin_list_lawyers"),
    aiInApproved(),
    // Edited or rejected by the lawyer: the AI got it wrong or incomplete.
    aiInApproved().in("review_state", ["edited", "rejected"]),
    aiInApproved().eq("review_state", "rejected"),
    reports().eq("review_status", "approved"),
    reports().eq("contract_type", "rental").not("review_status", "is", null),
    reports().eq("contract_type", "labor").not("review_status", "is", null),
    findings("high"), findings("mid"), findings("low"),
    db.from("geree_tailan").select("created_at,approved_at").not("review_status", "is", null)
      .gte("created_at", new Date(now.getTime() - 15 * 24 * HOUR).toISOString()).limit(1000),
    db.from("geree_tailan").select("created_at,approved_at").eq("review_status", "approved")
      .not("approved_at", "is", null).order("approved_at", { ascending: false }).limit(1000),
  ]);
  for (const r of [waiting, inProgress, overdue, lawyers, aiTotal, aiChanged, aiRejected, approved, rental, labor, high, mid, low, recent, reviewed]) {
    if (r.error) return dbErrorResponse(r.error);
  }

  const late = (overdue.data ?? []) as unknown as Overdue[];
  const dayAgo = now.getTime() - 24 * 3600_000;
  const byLawyer: Record<string, number> = {};
  for (const r of late) {
    const name = r.huulchid?.full_name;
    if (name) byLawyer[name] = (byLawyer[name] ?? 0) + 1;
  }
  const lawyerRows = (lawyers.data ?? []) as LawyerRow[];
  const total = aiTotal.count ?? 0, changed = aiChanged.count ?? 0;

  const perDay: Record<string, number> = {};
  for (const r of (recent.data ?? []) as Recent[]) {
    const day = ubDay(new Date(r.created_at).getTime());
    perDay[day] = (perDay[day] ?? 0) + 1;
  }
  const daily = Array.from({ length: 14 }, (_, i) => {
    const day = ubDay(now.getTime() - (13 - i) * 24 * HOUR);
    return { day, count: perDay[day] ?? 0 };
  });
  const times = ((reviewed.data ?? []) as Recent[])
    .map((r) => (new Date(r.approved_at!).getTime() - new Date(r.created_at).getTime()) / HOUR);

  return jsonResponse({
    report: {
      approved: approved.count ?? 0,
      byType: { rental: rental.count ?? 0, labor: labor.count ?? 0 },
      byRisk: { high: high.count ?? 0, mid: mid.count ?? 0, low: low.count ?? 0 },
      daily,
      avgReviewHours: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null,
    },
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
      items: store.laws.map(({ id, code, title, body, category }) => ({ id, code, title, body, category })),
    },
    pricing: store.pricing,
    aiEditRate: { total, edited: changed, rejected: aiRejected.count ?? 0, rate: total > 0 ? (changed / total) * 100 : 0 },
  });
}
