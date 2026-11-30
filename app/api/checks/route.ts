import { NextResponse } from "next/server";
import { store } from "@/lib/store";

import { createClient } from "@supabase/supabase-js";
import { intakeEnabled, intakeLimitMiB } from "@/lib/intake";
import { parseSubmission, UploadError } from "@/lib/contract-upload";

export async function GET() {
  const checks = store.checks
    .filter((c) => c.userId === "usr_demo")
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((c) => ({
      id: c.id,
      type: c.type,
      status: c.status,
      package: c.package,
      createdAt: c.createdAt,
      paidAt: c.paidAt,
      deliveredAt: c.deliveredAt,
      lawyerName: c.lawyerName,
      overallRisk: c.overallRisk,
      pages: c.pages,
      amount: c.amount,
    }));

  return NextResponse.json(checks);
}

export async function POST(req: Request) {
  if (!intakeEnabled()) return NextResponse.json({ error: "Демо горимд жишээ гэрээ ашиглана уу." }, { status: 403 });
  const authorization = req.headers.get("authorization") || "";
  const token = /^Bearer ([^\s]+)$/.exec(authorization)?.[1];
  const unauthorized = () => NextResponse.json({ error: "Имэйлээр дахин нэвтэрнэ үү." }, { status: 401 });
  if (!token) return unauthorized();
  try {
    const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error: authError } = await db.auth.getUser(token);
    if (authError || !data.user) return unauthorized();
    const submission = await parseSubmission(req, intakeLimitMiB());
    const { error } = await db.from("contract_submissions").insert(submission);
    // The composite primary key makes a retry for this account idempotent.
    if (error && error.code !== "23505") throw error;
    return NextResponse.json({ id: submission.id }, { status: error ? 200 : 201 });
  } catch (error) {
    if (error instanceof UploadError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Хадгалж чадсангүй. Дахин оролдоно уу." }, { status: 503 });
  }
}
