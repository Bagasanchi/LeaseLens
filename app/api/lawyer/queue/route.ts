import { requireUser } from "@/lib/auth";
import { dbErrorResponse, jsonResponse, userDb } from "@/lib/db";

type Row = { id: string; contract_type: "rental" | "labor"; review_status: string; sla_due_at: string; created_at: string; lawyer_id: string | null; client_name: string; question: string };

// Reports waiting for a lawyer, plus the ones the signed-in lawyer has claimed.
// The database only returns rows this lawyer may see.
export async function GET(req: Request) {
  const auth = await requireUser(req, ["lawyer", "admin"]);
  if (!auth.ok) return auth.response;
  const { data, error } = await userDb(auth.token)
    .from("geree_tailan")
    .select("id,contract_type,review_status,sla_due_at,created_at,lawyer_id,client_name,question")
    .in("review_status", ["queued", "in_review"])
    .order("sla_due_at", { ascending: true })
    .limit(1000);
  if (error) return dbErrorResponse(error);
  const rows = (data ?? []) as Row[];
  const mine = rows.filter((r) => r.review_status === "in_review" && r.lawyer_id === auth.user.id);
  const waiting = rows.filter((r) => r.review_status === "queued");
  const item = (r: Row) => ({
    id: r.id,
    type: r.contract_type,
    clientName: r.client_name,
    question: r.question,
    slaDueAt: r.sla_due_at,
    createdAt: r.created_at,
    claimedByMe: r.review_status === "in_review",
  });
  return jsonResponse({ queue: [...mine, ...waiting].map(item), activeCount: mine.length });
}
