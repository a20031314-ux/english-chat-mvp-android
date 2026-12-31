import { createHmac, timingSafeEqual } from "node:crypto";
import { adsApply, adsSettings } from "../billing/ads.ts";
import { localDay, type PlanTerms, type PlanTier } from "../billing/plans.ts";
import type { OpicAccess } from "../exam/opic/access.ts";
import { issueAdRewardToken } from "./adReward.ts";
import { purposeSecret } from "./authToken.ts";
import { isIdentified } from "./identity.ts";
import { kvGetNumber, kvIncrBy, kvSetJsonIfAbsent } from "./kv.ts";

/**
 * 오픽 분석을 누가 받을 수 있나(사용자 2026-12-31 "무료는 스크립트 공부, 유료는 모의고사와 답변 분석").
 *
 * 세는 것은 하나 — 말한 답을 하나 받아쓸 때마다 한 개. 유료는 요금의 한 달 몫(plans.ts monthlyOpicAnswers)에서,
 * 무료는 광고로 받은 몫에서(광고 opicAdsPerAnswer편 = 답 하나). 못 받아썼거나 답이 비었으면 돌려준다.
 * 받아쓴 글에는 서명을 붙여, 무료가 받아쓰지 않은 글을 분석에 바로 보내지 못하게 한다.
 * 본 광고는 날이 바뀌어도 남는다 — 하루 상한은 광고를 권할 때만 본다. 서버가 확인한 광고는 언제나 몫에 더한다.
 */

type Who = { userId: string; tier: PlanTier; terms: Pick<PlanTerms, "monthlyOpicAnswers"> };

const MONTH_TTL = 70 * 24 * 60 * 60;
const DAY_TTL = 3 * 24 * 60 * 60;
/** 보고 아직 쓰지 않은 광고 몫을 두는 기간(볼 때마다 새로). */
const ADS_TTL = 90 * 24 * 60 * 60;

const today = (now: number) => localDay(now, null);
const monthKey = (userId: string, now: number) => `opic:answers:${userId}:${today(now).slice(0, 7)}`;
const adsKey = (userId: string) => `opic:ads:${userId}`;
const adDayKey = (userId: string, now: number) => `opic:adday:${userId}:${today(now)}`;

/** 화면이 보일 것 — 남은 몫, 또는 광고로 받는 길. */
export async function opicAccess({ userId, tier, terms }: Who, now = Date.now()): Promise<OpicAccess> {
  const limit = terms.monthlyOpicAnswers;
  if (!isIdentified(userId)) return { paid: limit > 0, left: 0, ads: null };
  if (limit > 0) return { paid: true, left: Math.max(0, limit - (await kvGetNumber(monthKey(userId, now)))), ads: null };
  const settings = adsSettings();
  const need = settings.opicAdsPerAnswer;
  const [watched, shownToday] = await Promise.all([kvGetNumber(adsKey(userId)), kvGetNumber(adDayKey(userId, now))]);
  const token = adsApply(tier, settings) && settings.opicDailyMax > 0 ? issueAdRewardToken(userId, "opic") : null;
  return {
    paid: false,
    left: Math.floor(Math.max(0, watched) / need),
    ads: token ? { need, watched: Math.max(0, watched) % need, more: shownToday < need * settings.opicDailyMax, token } : null,
  };
}

/** AdMob이 확인해 준 광고 한 편. 같은 거래는 한 번만. */
export async function grantOpicAd(userId: string, transactionId: string, now = Date.now()): Promise<"granted" | "duplicate" | "anonymous"> {
  if (!isIdentified(userId)) return "anonymous";
  if (!(await kvSetJsonIfAbsent(`ads:tx:${transactionId}`, { u: userId }, 7 * 24 * 60 * 60))) return "duplicate";
  await Promise.all([kvIncrBy(adsKey(userId), 1, ADS_TTL), kvIncrBy(adDayKey(userId, now), 1, DAY_TTL)]);
  return "granted";
}

/** 답 하나 몫을 쓴다. 남은 것이 없으면 null, 있으면 돌려주는 함수. */
export async function takeOpicAnswer({ userId, terms }: Who, now = Date.now()): Promise<(() => Promise<void>) | null> {
  if (!isIdentified(userId)) return null;
  if (terms.monthlyOpicAnswers > 0) {
    const key = monthKey(userId, now);
    const back = async () => void (await kvIncrBy(key, -1, MONTH_TTL));
    if ((await kvIncrBy(key, 1, MONTH_TTL)) <= terms.monthlyOpicAnswers) return back;
    await back();
    return null;
  }
  const need = adsSettings().opicAdsPerAnswer;
  const back = async () => void (await kvIncrBy(adsKey(userId), need, ADS_TTL));
  if ((await kvIncrBy(adsKey(userId), -need, ADS_TTL)) >= 0) return back;
  await back();
  return null;
}

const same = (userId: string, text: string) => `${userId}\n${text.replace(/\s+/g, " ").trim()}`;

/** 받아쓴 글에 붙이는 서명. 비밀이 없으면 null — 무료는 분석을 받을 수 없다. */
export function signHeard(userId: string, text: string): string | null {
  const key = purposeSecret("opicHeard");
  return key ? createHmac("sha256", key).update(same(userId, text)).digest("base64url") : null;
}

/** 한 답을 되풀이해 부를 수 있는 횟수 — 끊겼을 때 다시 시도할 만큼. */
const TRIES = 3;

/** 무료: 광고 몫으로 받아쓴 바로 그 글인가(같은 글을 끝없이 다시 분석하지 못하게 횟수도 센다). */
export async function heardIsOurs(userId: string, text: string, ticket: unknown, part: string): Promise<boolean> {
  const right = signHeard(userId, text);
  if (!right || typeof ticket !== "string") return false;
  const [given, expected] = [Buffer.from(ticket), Buffer.from(right)];
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  return (await kvIncrBy(`opic:tries:${right.slice(0, 24)}:${part}`, 1, ADS_TTL)) <= TRIES;
}
