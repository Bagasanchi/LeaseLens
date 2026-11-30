import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function account(req: Request, remove: boolean) {
  const token = /^Bearer (\S+)$/i.exec(req.headers.get("authorization") || "")?.[1];
  if (!token) return reply({ error: "Бүртгэлдээ нэвтэрнэ үү." }, 401);
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return reply({ error: "Бүртгэлийн үйлчилгээ тохируулагдаагүй байна." }, 503);
  const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
  const db = createClient(url, key, { ...options, global: { headers: { Authorization: `Bearer ${token}` } } });
  try {
    const { data: { user }, error } = await db.auth.getUser(token);
    if (error && (!error.status || error.status >= 500)) return reply({ error: "Бүртгэл шалгах үйлчилгээ түр боломжгүй байна." }, 503);
    if (!user?.email || error) return reply({ error: "Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү." }, 401);
    if (!remove) return reply({ id: user.id, email: user.email, createdAt: user.created_at });
    const input = await req.json().catch(() => null);
    if (typeof input?.confirmEmail !== "string" || input.confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      return reply({ error: "Баталгаажуулах имэйл тохирохгүй байна." }, 400);
    }

    const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    const deletion = secret
      ? await createClient(url, secret, options).auth.admin.deleteUser(user.id)
      : await db.rpc("delete_own_lease_account");
    if (deletion.error) {
      if (deletion.error.code === "PGRST202") return reply({ error: "Серверт бүртгэл устгах тохиргоо дутуу байна. Сайтын админд мэдэгдэнэ үү." }, 503);
      return reply({ error: "Бүртгэл устгаж чадсангүй. Дахин оролдоно уу." }, 503);
    }
    return reply({ deleted: true });
  } catch {
    return reply({ error: "Бүртгэлийн үйлчилгээтэй холбогдож чадсангүй." }, 503);
  }
}

export const GET = (req: Request) => account(req, false);
export const DELETE = (req: Request) => account(req, true);
