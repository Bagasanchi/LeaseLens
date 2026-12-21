// Shapes shared by the lawyer and admin review routes.
import { calculateOverallRisk, type RiskLevel } from "./risk";
import { findingId } from "./review-ids";
export { findingId, parseFindingId, text } from "./review-ids";

export type FindingRow = {
  report_id: string;
  position: number;
  topic: string;
  risk: RiskLevel;
  quote: string;
  explanation: string;
  suggestion: string;
  source: "ai" | "lawyer";
  review_state: "pending" | "approved" | "edited" | "rejected";
  law_reference: string;
  lawyer_note: string;
};

export const FINDING_COLUMNS =
  "report_id,position,topic,risk,quote,explanation,suggestion,source,review_state,law_reference,lawyer_note";


/** The finding as the lawyer review page expects it. */
export function toLawyerFinding(row: FindingRow) {
  return {
    id: findingId(row.report_id, row.position),
    clauseQuote: row.quote,
    risk: row.risk,
    explanation: row.explanation,
    lawArticleId: row.law_reference,
    suggestion: row.suggestion,
    source: row.source,
    status: row.review_state,
    lawyerNote: row.lawyer_note || undefined,
  };
}

export function overallRisk(rows: FindingRow[]): RiskLevel {
  return calculateOverallRisk(rows.map(toLawyerFinding)).overallRisk;
}

export const isRisk = (value: unknown): value is RiskLevel => value === "high" || value === "mid" || value === "low";

/** Reads a JSON body, or {} when it is missing or not an object. */
export async function readJson(req: Request): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}


export const tooLong = () => Response.json({ error: "Текст хэт урт байна. / The text is too long." }, { status: 400 });
