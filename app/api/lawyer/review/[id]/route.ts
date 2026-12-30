import { requireUser } from "@/lib/auth";
import { dbErrorResponse, isUuid, jsonResponse, userDb } from "@/lib/db";
import { FINDING_COLUMNS, overallRisk, toLawyerFinding, type FindingRow } from "@/lib/review";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(req, ["lawyer", "admin"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return jsonResponse({ error: "Шалгалт олдсонгүй" }, 404);
  const db = userDb(auth.token);
  const [report, findings] = await Promise.all([
    db.from("geree_tailan")
      .select("id,contract_type,question,summary,contract_text,review_status,sla_due_at,lawyer_id,lawyer_note,client_name")
      .eq("id", id).not("review_status", "is", null).maybeSingle(),
    db.from("tailan_dugnelt").select(FINDING_COLUMNS).eq("report_id", id).order("position"),
  ]);
  if (report.error) return dbErrorResponse(report.error);
  if (findings.error) return dbErrorResponse(findings.error);
  if (!report.data) return jsonResponse({ error: "Шалгалт олдсонгүй" }, 404);
  const rows = (findings.data ?? []) as FindingRow[];
  const r = report.data;
  return jsonResponse({
    id: r.id,
    type: r.contract_type,
    clientName: r.client_name,
    question: r.question,
    summary: r.summary,
    maskedText: r.contract_text ?? "",
    status: r.review_status,
    claimedByMe: r.review_status === "in_review" && r.lawyer_id === auth.user.id,
    lawyerNote: r.lawyer_note,
    findings: rows.map(toLawyerFinding),
    overallRisk: overallRisk(rows),
    slaDueAt: r.sla_due_at,
  });
}
