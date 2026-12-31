import type { NextRequest } from "next/server";
import { getDailyOpUsed } from "./entitlementStore.ts";
import { isIdentified } from "./identity.ts";
import { kvIncrBy } from "./kv.ts";
import type { MeteredOp } from "./modelCalls.ts";
import { requestUserId } from "./premiumRequest.ts";

/**
 * 오픽 분석의 하루 상한 — 요금별 몫(opicAccess.ts)과 따로, 되풀이 요청을 막는 안전선(40분 모의고사 여섯 번쯤이나 여러 문항 연습 열두 번 · 한 문제 연습 예순 번 · 다시 말하기).
 * 누군지 모르는 요청은 한 이름에 모두 묶여 있어 세지 않는다(aiHelp.ts와 같음).
 */
const DAILY = { opicListen: 110, opicAnswer: 110, opicReport: 12, opicOne: 60, opicAgain: 30 } as const satisfies Partial<Record<MeteredOp, number>>;

/** 오늘 아직 부를 수 있나(기록은 라우트의 meterRequest가). 세지 못하면 막지 않는다. */
export async function opicAllowed(request: NextRequest, op: keyof typeof DAILY): Promise<boolean> {
  const userId = requestUserId(request);
  if (!isIdentified(userId)) return true;
  return (await getDailyOpUsed(userId, op).catch(() => 0)) < DAILY[op];
}

/** 채점 비교 점검(scripts/opic-score, simcheck- id)이 하루에 모두 합해 부를 수 있는 수 — 시험 답 11묶음을 한 번 돌릴 만큼. */
const CHECKS = { answer: 180, report: 15 } as const;

export async function opicCheckAllowed(part: keyof typeof CHECKS, now = Date.now()): Promise<boolean> {
  const day = new Date(now).toISOString().slice(0, 10);
  return (await kvIncrBy(`opic:checks:${part}:${day}`, 1, 3 * 24 * 60 * 60)) <= CHECKS[part];
}
