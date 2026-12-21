import { requireUser } from "@/lib/auth";
import { dbErrorResponse, isUuid, jsonResponse, userDb } from "@/lib/db";

// Takes a report away from the lawyer reviewing it and puts it back in the queue.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(req, ["admin"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return jsonResponse({ error: "Шалгалт олдсонгүй" }, 404);
  const { error } = await userDb(auth.token).rpc("release_review", { report: id });
  if (error) return dbErrorResponse(error);
  return jsonResponse({ success: true });
}
