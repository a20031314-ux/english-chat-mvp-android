import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/server/accountRequest";
import { appleAccountGone } from "@/lib/server/accountStore";
import { verifyAppleEvent } from "@/lib/server/appleSignIn";

export const dynamic = "force-dynamic";

/**
 * 애플이 보내는 계정 변경 알림(개발자 콘솔 기본 앱 ID의 "Server to Server Notification Endpoint").
 * Apple 계정이 완전히 지워지면 우리 쪽 연결도 정리한다. 앱 연결만 끊은 것(consent-revoked)은
 * 다시 로그인하면 같은 계정으로 돌아와야 하므로 기록을 지우지 않는다. 이메일 전달 설정은 쓰지 않는다.
 *
 * POST { payload: 서명된 글 }
 */
export async function POST(request: NextRequest) {
  const body = await readJsonBody<{ payload?: unknown }>(request, 20_000);
  const event = typeof body?.payload === "string" ? await verifyAppleEvent(body.payload) : null;
  if (!event) return NextResponse.json({ error: "INVALID" }, { status: 401 });
  if (event.type === "account-delete" || event.type === "account-deleted") await appleAccountGone(event.sub);
  return NextResponse.json({ ok: true });
}
