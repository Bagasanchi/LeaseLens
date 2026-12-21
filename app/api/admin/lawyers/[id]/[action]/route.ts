import { requireUser } from "@/lib/auth";
import { dbErrorResponse, isUuid, jsonResponse, userDb } from "@/lib/db";

// verify: the lawyer can take reviews. reject/suspend: they can't, and their
// open reviews go back to the queue.
export async function POST(req: Request, { params }: { params: Promise<{ id: string; action: string }> }) {
  const auth = await requireUser(req, ["admin"]);
  if (!auth.ok) return auth.response;
  const { id, action } = await params;
  if (!isUuid(id)) return jsonResponse({ error: "Хуульч олдсонгүй" }, 404);
  if (!["verify", "reject", "suspend"].includes(action)) return jsonResponse({ error: "Unknown action" }, 404);
  const { error } = await userDb(auth.token).rpc("admin_set_lawyer", { lawyer: id, action });
  if (error) return dbErrorResponse(error);
  return jsonResponse({ success: true });
}
