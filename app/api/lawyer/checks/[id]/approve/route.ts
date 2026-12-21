import { requireUser } from "@/lib/auth";
import { dbErrorResponse, isUuid, jsonResponse, userDb } from "@/lib/db";
import { readJson, text, tooLong } from "@/lib/review";

// Signs off the report. The database refuses while any finding is undecided.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(req, ["lawyer"]);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return jsonResponse({ error: "Шалгалт олдсонгүй" }, 404);
  const note = text((await readJson(req)).generalNote, 4000);
  if (note === null) return tooLong();
  const { error } = await userDb(auth.token).rpc("approve_review", { report: id, note });
  if (error) {
    if (error.code === "P0409" && /decision/i.test(error.message)) {
      return jsonResponse({ error: "Бүх дүгнэлтийг хянах хүртэл баталж илгээх боломжгүй" }, 409);
    }
    return dbErrorResponse(error);
  }
  return jsonResponse({ success: true, status: "approved" });
}
