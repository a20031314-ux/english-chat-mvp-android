import { NextRequest, NextResponse } from "next/server";
import { authorizeUrl, backWith, readState, returnTarget, socialBase } from "@/lib/server/socialLogin";

export const dynamic = "force-dynamic";

/** 브라우저가 여는 주소: 서명을 확인하고 카카오·애플 로그인 화면으로 보낸다. */
export async function GET(request: NextRequest) {
  const signed = request.nextUrl.searchParams.get("state") ?? "";
  const state = readState(signed);
  if (!state) return NextResponse.redirect(backWith(returnTarget(null), { login_error: "failed" }), 303);
  return NextResponse.redirect(authorizeUrl(state, signed, socialBase(request.url)), 303);
}
