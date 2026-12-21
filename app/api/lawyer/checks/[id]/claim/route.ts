import { requireUser } from "@/lib/auth";
import { dbErrorResponse, isUuid, jsonResponse, userDb } from "@/lib/db";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(req, ["lawyer"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return jsonResponse({ error: "Шалгалт олдсонгүй" }, 404);
  const { error } = await userDb(auth.token).rpc("claim_review", { report: id });
  if (error) return dbErrorResponse(error);
  return jsonResponse({ success: true, check: { id, status: "in_review" } });
}
