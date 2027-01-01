import { localDay, type PlanTerms } from "../billing/plans.ts";
import type { OpicAccess } from "../exam/opic/access.ts";
import { isIdentified } from "./identity.ts";
import { kvGetNumber, kvIncrBy } from "./kv.ts";

/**
 * 오픽 답안 분석은 유료 — 한 문제 연습의 답, 그리고 모의고사 분석을 빼기 전부터 구독 중인 사람의 모의고사(사용자 2027-01-01).
 * 말한 답을 하나 받아쓸 때마다 요금의 한 달 몫(plans.ts monthlyOpicAnswers)에서 하나. 못 받아썼거나 답이 비었으면 돌려준다.
 */

type Who = { userId: string; terms: Pick<PlanTerms, "monthlyOpicAnswers">; keepsMock?: boolean };

const MONTH_TTL = 70 * 24 * 60 * 60;
const monthOf = (now: number) => localDay(now, null).slice(0, 7);
const monthKey = (userId: string, now: number) => `opic:answers:${userId}:${monthOf(now)}`;

/** 화면이 보일 것 — 유료인지, 이번 달 남은 몫, 모의고사도 분석하는지. */
export async function opicAccess({ userId, terms, keepsMock = false }: Who, now = Date.now()): Promise<OpicAccess> {
  const limit = terms.monthlyOpicAnswers;
  if (limit === 0 || !isIdentified(userId)) return { paid: limit > 0, left: 0, keepsMock: false };
  return { paid: true, left: Math.max(0, limit - (await kvGetNumber(monthKey(userId, now)))), keepsMock };
}

/** 답 하나 몫을 쓴다. 남은 것이 없으면 null, 있으면 돌려주는 함수. */
export const takeOpicAnswer = (who: Who, now = Date.now()) => take(monthKey, who, now);

/** 분석도 종류마다 한 달 몫까지만 — 받아쓰기를 거치지 않고 분석만 바로 부르는 요청을 막는다(받아쓴 답보다 많이 분석할 일은 없다). */
export const takeOpicAnalysis = (part: "answer" | "report" | "again", who: Who, now = Date.now()) =>
  take((userId, at) => `opic:analyzed:${part}:${userId}:${monthOf(at)}`, who, now);

async function take(keyOf: (userId: string, now: number) => string, { userId, terms }: Who, now: number): Promise<(() => Promise<void>) | null> {
  if (terms.monthlyOpicAnswers === 0 || !isIdentified(userId)) return null;
  const key = keyOf(userId, now);
  const back = async () => void (await kvIncrBy(key, -1, MONTH_TTL));
  if ((await kvIncrBy(key, 1, MONTH_TTL)) <= terms.monthlyOpicAnswers) return back;
  await back();
  return null;
}
