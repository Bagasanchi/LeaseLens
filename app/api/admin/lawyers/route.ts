import { requireUser } from "@/lib/auth";
import { dbErrorResponse, jsonResponse, userDb } from "@/lib/db";
import { readJson, text, tooLong } from "@/lib/review";

type Row = {
  user_id: string; email: string | null; full_name: string; license_number: string; verified: boolean;
  suspended: boolean; active_reviews: number; approved_reviews: number; created_at: string;
};

export async function GET(req: Request) {
  const auth = await requireUser(req, ["admin"]);
  if (!auth.ok) return auth.response;
  const { data, error } = await userDb(auth.token).rpc("admin_list_lawyers");
  if (error) return dbErrorResponse(error);
  return jsonResponse(((data ?? []) as Row[]).map((l) => ({
    id: l.user_id,
    email: l.email,
    name: l.full_name,
    licenseNumber: l.license_number,
    verified: l.verified,
    suspended: l.suspended,
    activeChecks: Number(l.active_reviews),
    approvedChecks: Number(l.approved_reviews),
    createdAt: l.created_at,
  })));
}

// Registers an existing account as a lawyer. They start unverified.
export async function POST(req: Request) {
  const auth = await requireUser(req, ["admin"]);
  if (!auth.ok) return auth.response;
  const body = await readJson(req);
  const email = text(body.email, 320), name = text(body.name, 120), license = text(body.licenseNumber, 40);
  if (email === null || name === null || license === null) return tooLong();
  if (!email.trim() || !name.trim() || !license.trim()) {
    return jsonResponse({ error: "Имэйл, нэр, үнэмлэхийн дугаар шаардлагатай" }, 400);
  }
  const { data, error } = await userDb(auth.token).rpc("admin_add_lawyer", {
    account_email: email, name, license,
  });
  if (error) {
    if (error.code === "P0002") {
      return jsonResponse({ error: "Энэ имэйлтэй бүртгэл алга. Хуульч эхлээд /me хуудсаар нэг удаа нэвтэрнэ үү." }, 404);
    }
    return dbErrorResponse(error);
  }
  return jsonResponse({ id: data }, 201);
}
