import { NextRequest, NextResponse } from "next/server";
import { meterRequest, recordTokens } from "@/lib/server/meterRequest";
import { makeNews } from "@/lib/server/newsMake";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * 읽기 탭 뉴스 자동 업데이트(server/newsMake.ts) — 예약 작업(vercel.json crons)이 `Authorization: Bearer $CRON_SECRET`으로 한 시간마다 부른다.
 * 그날 한 편을 이미 만들었으면 아무것도 안 함. 멈추기는 /ops → 뉴스.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await makeNews((op, usage) => {
        void meterRequest(request, op);
        void recordTokens(op, usage);
      }));
  } catch (error) {
    console.error("[news]", error);
    return NextResponse.json({ error: error instanceof Error ? error.message.slice(0, 200) : "failed" }, { status: 502 });
  }
}
