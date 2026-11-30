import { NextRequest, NextResponse } from "next/server";
import { intakeEnabled } from "./lib/intake";

export function proxy(req: NextRequest) {
  if (req.method === "DELETE" && req.nextUrl.pathname === "/api/account") {
    return NextResponse.next();
  }
  if (req.method === "POST" && req.nextUrl.pathname === "/api/checks" && intakeEnabled()) {
    return NextResponse.next();
  }
  if (process.env.VERCEL && !["GET", "HEAD"].includes(req.method)) {
    return NextResponse.json({error:"Нийтийн демо зөвхөн жишээ өгөгдөл харуулна."},{status:403});
  }
  return NextResponse.next();
}
export const config = { matcher: "/api/:path*" };
