import { localDay, type PlanTerms } from "../billing/plans.ts";
import type { OpicAccess } from "../exam/opic/access.ts";
import { isIdentified } from "./identity.ts";
import { kvGetNumber, kvIncrBy } from "./kv.ts";

/**
 * 오픽 모의고사와 답변 분석은 유료(사용자 2026-12-31 — 무료는 스크립트 공부와 한 문제 풀기까지).
 * 말한 답을 하나 받아쓸 때마다 요금의 한 달 몫(plans.ts monthlyOpicAnswers)에서 하나. 못 받아썼거나 답이 비었으면 돌려준다.
 */

type Who = { userId: string; terms: Pick<PlanTerms, "monthlyOpicAnswers"> };

const MONTH_TTL = 70 * 24 * 60 * 60;
const monthKey = (userId: string, now: number) => `opic:answers:${userId}:${localDay(now, null).slice(0, 7)}`;

/** 화면이 보일 것 — 모의고사가 든 요금인지, 이번 달 남은 몫. */
export async function opicAccess({ userId, terms }: Who, now = Date.now()): Promise<OpicAccess> {
  const limit = terms.monthlyOpicAnswers;
  if (limit === 0 || !isIdentified(userId)) return { paid: limit > 0, left: 0 };
  return { paid: true, left: Math.max(0, limit - (await kvGetNumber(monthKey(userId, now)))) };
}

/** 답 하나 몫을 쓴다. 남은 것이 없으면 null, 있으면 돌려주는 함수. */
export async function takeOpicAnswer({ userId, terms }: Who, now = Date.now()): Promise<(() => Promise<void>) | null> {
  if (terms.monthlyOpicAnswers === 0 || !isIdentified(userId)) return null;
  const key = monthKey(userId, now);
  const back = async () => void (await kvIncrBy(key, -1, MONTH_TTL));
  if ((await kvIncrBy(key, 1, MONTH_TTL)) <= terms.monthlyOpicAnswers) return back;
  await back();
  return null;
}
