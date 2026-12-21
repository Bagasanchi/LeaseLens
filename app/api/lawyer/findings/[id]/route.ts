import { requireUser } from "@/lib/auth";
import { dbErrorResponse, jsonResponse, userDb } from "@/lib/db";
import { FINDING_COLUMNS, isRisk, parseFindingId, readJson, text, toLawyerFinding, tooLong, type FindingRow } from "@/lib/review";

// Approve, edit or reject one finding of a report the lawyer has claimed.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(req, ["lawyer"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const ref = parseFindingId(id);
  if (!ref) return jsonResponse({ error: "Дүгнэлт олдсонгүй" }, 404);
  const body = await readJson(req);
  const action = body.action;
  if (action !== "approve" && action !== "edit" && action !== "reject") {
    return jsonResponse({ error: "Үйлдэл шаардлагатай (approve|edit|reject)" }, 400);
  }
  const explanation = text(body.explanation, 5000), suggestion = text(body.suggestion, 5000), note = text(body.lawyerNote, 2000);
  if (explanation === null || suggestion === null || note === null) return tooLong();
  if (body.risk !== undefined && !isRisk(body.risk)) return jsonResponse({ error: "Эрсдэлийн түвшин буруу" }, 400);

  const db = userDb(auth.token);
  const { error } = await db.rpc("review_finding", {
    report: ref.reportId,
    pos: ref.position,
    decision: action,
    new_risk: action === "edit" ? (body.risk ?? null) : null,
    new_explanation: action === "edit" ? explanation || null : null,
    new_suggestion: action === "edit" ? suggestion || null : null,
    note,
  });
  if (error) return dbErrorResponse(error);
  const saved = await db.from("lease_ai_findings").select(FINDING_COLUMNS)
    .eq("report_id", ref.reportId).eq("position", ref.position).single();
  if (saved.error) return dbErrorResponse(saved.error);
  return jsonResponse(toLawyerFinding(saved.data as FindingRow));
}
