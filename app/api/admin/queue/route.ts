import { requireUser } from "@/lib/auth";
import { dbErrorResponse, jsonResponse, userDb } from "@/lib/db";

type Row = {
  id: string; contract_type: "rental" | "labor"; review_status: string; sla_due_at: string;
  created_at: string; lawyer_id: string | null; lease_lawyers: { full_name: string } | null;
};

// Every report waiting for or under lawyer review.
export async function GET(req: Request) {
  const auth = await requireUser(req, ["admin"]);
  if (!auth.ok) return auth.response;
  const { data, error } = await userDb(auth.token)
    .from("lease_ai_reports")
    .select("id,contract_type,review_status,sla_due_at,created_at,lawyer_id,lease_lawyers(full_name)")
    .in("review_status", ["queued", "in_review"])
    .order("sla_due_at", { ascending: true })
    .limit(500);
  if (error) return dbErrorResponse(error);
  return jsonResponse(((data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id,
    type: r.contract_type,
    status: r.review_status,
    slaDueAt: r.sla_due_at,
    createdAt: r.created_at,
    lawyerId: r.lawyer_id ?? undefined,
    lawyerName: r.lease_lawyers?.full_name,
  })));
}
