import { NextRequest, NextResponse } from "next/server";
import { intakeEnabled } from "./lib/intake";
import { isReviewAction } from "./lib/review-actions";

export function proxy(req: NextRequest) {
  if(req.method==="POST" && ["/api/contract-text","/api/contract-review","/api/extract"].includes(req.nextUrl.pathname) && process.env.CONTRACT_REVIEW_ENABLED==="true") return NextResponse.next();
  if (req.method === "DELETE" && req.nextUrl.pathname === "/api/account") {
    return NextResponse.next();
  }
  if (req.method === "POST" && req.nextUrl.pathname === "/api/checks" && intakeEnabled()) {
    return NextResponse.next();
  }
  // Lawyer review and admin review actions: each route checks the sign-in, and the
  // database checks the role and review state on every change. Admin pricing is
  // still demo data, so it stays blocked.
  if (["POST", "PATCH"].includes(req.method) && isReviewAction(req.nextUrl.pathname)) {
    return NextResponse.next();
  }
  if (process.env.VERCEL && !["GET", "HEAD"].includes(req.method)) {
    return NextResponse.json({error:"Нийтийн демо зөвхөн жишээ өгөгдөл харуулна."},{status:403});
  }
  return NextResponse.next();
}
export const config = { matcher: "/api/:path*" };
