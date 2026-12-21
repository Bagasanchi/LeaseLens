import { requireUser } from "@/lib/auth";
import { dbErrorResponse, isUuid, jsonResponse, userDb } from "@/lib/db";
import { FINDING_COLUMNS, isRisk, readJson, text, toLawyerFinding, tooLong, type FindingRow } from "@/lib/review";

// A lawyer adds their own finding. The quote must appear word for word in the contract.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(req, ["lawyer"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return jsonResponse({ error: "Шалгалт олдсонгүй" }, 404);
  const body = await readJson(req);
  const quote = text(body.clauseQuote, 5000), explanation = text(body.explanation, 5000);
  const suggestion = text(body.suggestion, 5000), law = text(body.lawArticleId, 200);
  if (quote === null || explanation === null || suggestion === null || law === null) return tooLong();
  if (!quote.trim() || !explanation.trim()) return jsonResponse({ error: "Заалт ба тайлбар шаардлагатай" }, 400);
  const risk = body.risk ?? "mid";
  if (!isRisk(risk)) return jsonResponse({ error: "Эрсдэлийн түвшин буруу" }, 400);

  const db = userDb(auth.token);
  // Quotes are matched exactly; only trim the ends a copy-paste may add.
  const { data: position, error } = await db.rpc("add_lawyer_finding", {
    report: id, quote: quote.trim(), new_risk: risk, new_explanation: explanation, new_suggestion: suggestion, law,
  });
  if (error) {
    if (error.code === "22023" && /quote/i.test(error.message)) {
      return jsonResponse({ error: "Ишлэл гэрээний текстэд яг ийм хэлбэрээр байх ёстой. Гэрээнээс хуулж тавина уу." }, 400);
    }
    return dbErrorResponse(error);
  }
  const saved = await db.from("lease_ai_findings").select(FINDING_COLUMNS).eq("report_id", id).eq("position", position).single();
  if (saved.error) return dbErrorResponse(saved.error);
  return jsonResponse(toLawyerFinding(saved.data as FindingRow), 201);
}
