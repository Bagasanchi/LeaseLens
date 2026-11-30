import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "SMS нэвтрэлт идэвхгүй байна. Миний санд имэйлээр нэвтэрнэ үү." },
    { status: 410 },
  );
}
