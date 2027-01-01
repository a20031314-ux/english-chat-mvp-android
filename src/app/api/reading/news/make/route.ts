import { NextRequest, NextResponse } from "next/server";
import { meterRequest, recordTokens } from "@/lib/server/meterRequest";
import { growNews, makeNews } from "@/lib/server/newsMake";
import { noteRun } from "@/lib/server/newsStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * 읽기 탭 뉴스 자동 업데이트(server/newsMake.ts) — 예약 작업(vercel.json crons)이 `Authorization: Bearer $CRON_SECRET`으로 한 시간마다 부른다.
 * 그날 한 편을 이미 만들었으면, 올린 기사에서 사전에 없는 낱말을 한 편씩 카드로 더한다(server/wordGrow.ts). 멈추기는 /ops → 뉴스.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const meter: Parameters<typeof makeNews>[0] = (op, usage) => {
      void meterRequest(request, op);
      void recordTokens(op, usage);
    };
    await noteRun({ started: true });
    const made = await makeNews(meter);
    await noteRun(made);
    // 기사를 만들지 않은 번에는 이미 올린 기사의 새 낱말을 사전에.
    return NextResponse.json(made.stopped ? { ...made, words: await growNews(meter) } : made);
  } catch (error) {
    console.error("[news]", error);
    const why = error instanceof Error ? error.message.slice(0, 200) : "failed";
    await noteRun({ error: why });
    return NextResponse.json({ error: why }, { status: 502 });
  }
}
