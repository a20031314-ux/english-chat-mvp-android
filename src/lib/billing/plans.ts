/**
 * The paid plans and what each one gives (hub/work/drafts/pricing-2026-10.md "최종").
 *
 * Every plan is the same shape — today's pack, a few minutes of free talk a
 * day, then points the learner bought — so a day of practice is the unit of
 * the subscription as it is the unit of learning: the minutes reset each day
 * and never carry over, which also keeps the worst case of what a subscriber
 * can cost known in advance.
 *
 *   2,900 won  script_monthly   5 minutes every 3 days   20 chats   (stage scripts are free for everyone)
 *   4,900 won  lite_monthly     7 minutes a day   30 chats   library trial
 *   6,500 won  plus_monthly    10 minutes a day   50 chats   library trial
 *  12,900 won  premium_monthly 30 minutes a day  100 chats   whole library, 2 extra packs
 *
 * 2026-11-02 사용자 결정: 라이트·플러스는 시간 그대로 가격만 +1,000원, 프리미엄은 12,900원·하루 30분
 * (그 사이는 구매 포인트가 메움). 화면의 가격은 스토어 값이라 Play·App Store 가격은 사람이 바꾼다 —
 * 한도(분)는 이 표가 정해 서버에 바로 반영된다.
 *
 * premium_monthly is the plan that already exists at 9,900 won with 80 points
 * a month. Its price is changed in Play by a person, on a day this server
 * cannot know, so its new terms wait behind PREMIUM_DAILY_PLAN_FROM: until that is
 * switched on, premium keeps exactly what its subscribers are paying for now.
 * lite and plus have no old terms — they apply the moment the products exist.
 *
 * Pure: the server, the screens and the tests read the same table.
 */

import {
  FREE_DAILY_CHAT_LIMIT,
  FREE_LIFETIME_ROLEPLAY_POINTS,
  FREE_SCRIPTS_APP_TRIAL_POINTS,
  FREE_PACK_DAYS_PER_WEEK,
  PREMIUM_ENTITLEMENT_ID,
  PREMIUM_MONTHLY_IMPORT_POINTS,
  PREMIUM_MONTHLY_PRODUCT_ID,
} from "./config.ts";

export type PlanTier = "free" | "script" | "lite" | "plus" | "premium";

export const PAID_TIERS: readonly Exclude<PlanTier, "free">[] = ["script", "lite", "plus", "premium"];

/** Play product ids, without the base plan RevenueCat may add after a colon. */
export const PLAN_PRODUCT_IDS: Record<Exclude<PlanTier, "free">, string> = {
  script: "script_monthly",
  lite: "lite_monthly",
  plus: "plus_monthly",
  premium: PREMIUM_MONTHLY_PRODUCT_ID,
};

/**
 * The day premium moves to 8,900 won terms (15 minutes a day, no monthly
 * points), as "YYYY-MM-DD" in UTC. Null until a person has changed the price
 * in Play Console: set it in the same push as that change, or after, never
 * before — until then premium subscribers are paying 9,900 won for 80 points
 * a month, and that is what they get.
 *
 * The month of the switch still grants the 80 points, so nobody loses points
 * they were given for a month they already paid for; the next month they are
 * gone and the daily minutes are the plan.
 */
export const PREMIUM_DAILY_PLAN_FROM: string | null = "2026-10-22"; // 사용자 결정 2026-10-23 03:26 KST(UTC 10-22): Play·App Store 가격 8,900원으로 같은 날

/** Whether premium is on its daily terms at this moment, and whether this month still grants the old points. */
export function premiumDailyAt(now: number, from: string | null = PREMIUM_DAILY_PLAN_FROM): { daily: boolean; keepGrant: boolean } {
  if (!from) return { daily: false, keepGrant: true };
  const today = new Date(now).toISOString().slice(0, 10);
  if (today < from) return { daily: false, keepGrant: true };
  return { daily: true, keepGrant: today.slice(0, 7) === from.slice(0, 7) };
}

export type PlanTerms = {
  tier: PlanTier;
  /** Free-talk minutes a day before points are spent. Null where there is no daily allowance. */
  dailyCallMinutes: number | null;
  /** The minutes above last this many days: 1 = a day, 3 = the script plan's "5 minutes every three days". */
  callWindowDays: number;
  /** 무료의 평생 통화 체험 포인트(유료는 0 — 지급분·구매분을 씀). 대본 앱(2.76~)의 무료는 통화 없음 = 0. */
  freeTrialPoints: number;
  /** Points granted each month. Only the old premium terms have any. */
  monthlyGrantPoints: number;
  /** Chat messages a day; null for no limit. */
  dailyChat: number | null;
  /** Every video in this month's library, rather than the free trial. */
  libraryOpen: boolean;
  /** Daily packs beyond the free one. */
  extraPacks: number;
  /** Importing your own video with points. */
  canImport: boolean;
  /** Won a month, for the screen's comparison only; the store's price is the one shown on the button. */
  priceKrw: number | null;
  /**
   * 누를 때만 도는 AI 도움(번역·표현 카드·문장분석·표현 자세히·단위·단어 뜻)의 하루 한도.
   * 사람끼리 주고받는 것(메시지·묻기·방 대화)은 세지 않는다(hub/work/drafts/ai-help-limits.md).
   */
  dailyAiHelp: number;
  /** 말하는 방 자막(받아쓰기) 하루 줄 수. 한 줄 ≈ 6초라 100줄 ≈ 10분. 넘으면 자막만 멈추고 음성은 계속. */
  dailyCaptionLines: number;
  /** 오늘의 팩을 7일 동안 며칠까지. null이면 매일. */
  packDaysPerWeek: number | null;
  /** My 단계 대본에서 하루에 확인받을 수 있는 내 줄 수(받아쓰기 + 확인 한마디, 줄당 약 1원). 하루 대본 하나는 다시 하기까지 넉넉히. */
  dailyScriptLines: number;
  /**
   * 오픽에서 말한 답을 한 달에 몇 개까지 분석받나 — 모의고사·연습·다시 말하기가 같은 몫을 쓴다(모의고사 1회 = 15).
   * 0이면 답안 분석과 모의고사 4회부터가 없다.
   */
  monthlyOpicAnswers: number;
};

/**
 * 요금별 AI 도움·방 자막 한도(흑자 구조 2026-10-20). 듣기(TTS)는 통화가 같은 길로 소리를 내서 한도를 두지 않는다.
 */
const HELP_LIMITS = {
  free: { dailyAiHelp: 20, dailyCaptionLines: 100, dailyScriptLines: 25, monthlyOpicAnswers: 0 },
  script: { dailyAiHelp: 60, dailyCaptionLines: 100, dailyScriptLines: 25, monthlyOpicAnswers: 15 },
  lite: { dailyAiHelp: 100, dailyCaptionLines: 300, dailyScriptLines: 25, monthlyOpicAnswers: 60 },
  plus: { dailyAiHelp: 150, dailyCaptionLines: 600, dailyScriptLines: 25, monthlyOpicAnswers: 120 },
  premium: { dailyAiHelp: 300, dailyCaptionLines: 1200, dailyScriptLines: 40, monthlyOpicAnswers: 300 },
} as const;

/**
 * 대본 앱(2.76~, 2026-10-28 사용자 "무료는 스크립트만, 저가구독은 B"): 무료는 채팅·자유 통화 없이 My 단계 대본만,
 * 대본 플랜(2,900원)은 사흘마다 통화 5분 + 채팅 하루 20번. 옛 앱의 무료는 예전 그대로(채팅 7·팩 주 2번·통화 체험 10포인트).
 */
export type TermsOptions = { scriptsApp?: boolean };

export function termsFor(tier: PlanTier, now = Date.now(), from: string | null = PREMIUM_DAILY_PLAN_FROM, options: TermsOptions = {}): PlanTerms {
  const premium = premiumDailyAt(now, from);
  const daily = { callWindowDays: 1, freeTrialPoints: 0 };
  switch (tier) {
    case "script":
      return { tier, dailyCallMinutes: 5, callWindowDays: 3, freeTrialPoints: 0, monthlyGrantPoints: 0, dailyChat: 20, libraryOpen: false, extraPacks: 0, canImport: true, priceKrw: 2900, ...HELP_LIMITS.script, packDaysPerWeek: 0 };
    case "lite":
      return { tier, dailyCallMinutes: 7, ...daily, monthlyGrantPoints: 0, dailyChat: 30, libraryOpen: false, extraPacks: 0, canImport: true, priceKrw: 4900, ...HELP_LIMITS.lite, packDaysPerWeek: null };
    case "plus":
      return { tier, dailyCallMinutes: 10, ...daily, monthlyGrantPoints: 0, dailyChat: 50, libraryOpen: false, extraPacks: 0, canImport: true, priceKrw: 6500, ...HELP_LIMITS.plus, packDaysPerWeek: null };
    case "premium":
      return premium.daily
        ? { tier, dailyCallMinutes: 30, ...daily, monthlyGrantPoints: premium.keepGrant ? PREMIUM_MONTHLY_IMPORT_POINTS : 0, dailyChat: 100, libraryOpen: true, extraPacks: 2, canImport: true, priceKrw: 12900, ...HELP_LIMITS.premium, packDaysPerWeek: null }
        : { tier, dailyCallMinutes: null, ...daily, monthlyGrantPoints: PREMIUM_MONTHLY_IMPORT_POINTS, dailyChat: null, libraryOpen: true, extraPacks: 0, canImport: true, priceKrw: 9900, ...HELP_LIMITS.premium, packDaysPerWeek: null };
    default:
      return options.scriptsApp
        ? { tier: "free", dailyCallMinutes: null, callWindowDays: 1, freeTrialPoints: FREE_SCRIPTS_APP_TRIAL_POINTS, monthlyGrantPoints: 0, dailyChat: 0, libraryOpen: false, extraPacks: 0, canImport: false, priceKrw: null, ...HELP_LIMITS.free, packDaysPerWeek: 0 }
        : { tier: "free", dailyCallMinutes: null, callWindowDays: 1, freeTrialPoints: FREE_LIFETIME_ROLEPLAY_POINTS, monthlyGrantPoints: 0, dailyChat: FREE_DAILY_CHAT_LIMIT, libraryOpen: false, extraPacks: 0, canImport: false, priceKrw: null, ...HELP_LIMITS.free, packDaysPerWeek: FREE_PACK_DAYS_PER_WEEK };
  }
}

/**
 * 통화 분이 걸린 기간의 첫날(YYYY-MM-DD): 하루짜리면 그날, 사흘짜리면 1970-01-01부터 사흘씩 끊은 칸의 첫날.
 * 사용자 시간대의 날(localDay)을 받는다 — 칸은 모두에게 같은 경계.
 */
export function callWindowStart(day: string, windowDays: number): string {
  if (windowDays <= 1) return day;
  const n = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  if (!Number.isFinite(n)) return day;
  const start = n - (((n % windowDays) + windowDays) % windowDays);
  return new Date(start * 86_400_000).toISOString().slice(0, 10);
}

/** The plan a store product belongs to. RevenueCat names Play subscriptions "product:base-plan". */
export function tierForProduct(productId: string | null | undefined): Exclude<PlanTier, "free"> | null {
  if (!productId) return null;
  const base = productId.split(":")[0]!.trim();
  for (const tier of PAID_TIERS) if (PLAN_PRODUCT_IDS[tier] === base) return tier;
  return null;
}

export function isPlanTier(value: unknown): value is PlanTier {
  return value === "free" || value === "script" || value === "lite" || value === "plus" || value === "premium";
}

/** As much of RevenueCat's subscriber record as telling the plan needs. */
export type SubscriberEntitlements = {
  subscriber?: {
    entitlements?: Record<string, { expires_date?: string | null; product_identifier?: string | null }>;
  };
};

/**
 * Which plan the active entitlement came from. Every plan unlocks the same
 * "premium" entitlement, so the product behind it is what tells 3,900 won from
 * 8,900. A product this table does not know — a promotional grant, a lifetime
 * entitlement given by hand — reads as premium, the plan everyone who had the
 * entitlement before there were three plans was on.
 */
export function planFromSubscriber(body: SubscriberEntitlements, now = Date.now()): PlanTier {
  const entitlement = body.subscriber?.entitlements?.[PREMIUM_ENTITLEMENT_ID];
  if (!entitlement) return "free";
  // A null expiry is a lifetime grant; anything else has to still be ahead of us.
  if (entitlement.expires_date !== null) {
    if (!entitlement.expires_date) return "free";
    const expiresAt = Date.parse(entitlement.expires_date);
    if (!Number.isFinite(expiresAt) || expiresAt <= now) return "free";
  }
  return tierForProduct(entitlement.product_identifier) ?? "premium";
}

/**
 * AI 채팅을 숨긴 때(한국 시각 2027-01-01 0시). 이때 구독 중이던 사람에게는 채팅을 남긴다(사용자 2026-12-30, lib/aiChat.ts).
 * 채팅 횟수가 적힌 요금제를 보고 결제한 사람들이라서다.
 */
export const CHAT_HIDDEN_FROM = Date.parse("2026-12-31T15:00:00Z");

/** 구독 하나가 언제 시작해 언제 끝나는지(끝이 null이면 끝나지 않음). */
export type SubscriptionSpan = { startedAt: string | null | undefined; expiresAt: string | null | undefined };

/**
 * 오픽 모의고사 결과에서 답안 분석과 예상 등급을 뺀 때(한국 시각 2027-01-04 0시). 이때 구독 중이던 사람에게는
 * 구독이 끝날 때까지 남긴다(사용자 2027-01-01, lib/exam/opic/access.ts). 분석이 든 요금제를 보고 결제한 사람들이라서다.
 */
export const MOCK_ANALYSIS_HIDDEN_FROM = Date.parse("2027-01-03T15:00:00Z");

/**
 * 어떤 기능을 숨긴 때(hiddenFrom)에 이미 구독 중이었는지. 구독마다 그때를 품고 있었는지만 본다 —
 * 요금제를 바꾸면 스토어에 새 구독이 생기므로, 지금 구독의 시작일만 보면 오래된 구독자를 놓친다.
 * 지금도 구독 중인지는 부르는 쪽이 따로 확인한다.
 */
export function subscribedBefore(hiddenFrom: number, spans: SubscriptionSpan[], now = Date.now()): boolean {
  // 아직 숨기기 전이면 지금 구독 중인 사람.
  const at = Math.min(hiddenFrom, now);
  return spans.some(({ startedAt, expiresAt }) => {
    const start = Date.parse(startedAt ?? "");
    if (!Number.isFinite(start) || start >= at) return false;
    return expiresAt === null || Date.parse(expiresAt ?? "") > at;
  });
}

/** The highest of several plans, for someone who somehow holds two. */
export function bestTier(tiers: PlanTier[]): PlanTier {
  const order: PlanTier[] = ["free", "script", "lite", "plus", "premium"];
  return tiers.reduce<PlanTier>((best, tier) => (order.indexOf(tier) > order.indexOf(best) ? tier : best), "free");
}

/**
 * The learner's day, from the minutes their clock is ahead of UTC. Allowances
 * reset at their midnight. Without an offset the day is Korea's, where most
 * learners are.
 */
export function localDay(now: number, offsetMinutes: number | null): string {
  const offset = offsetMinutes ?? 9 * 60;
  return new Date(now + offset * 60_000).toISOString().slice(0, 10);
}

/** Minutes the learner's clock is ahead of UTC (the negative of Date#getTimezoneOffset). */
export const TZ_OFFSET_HEADER = "x-tz-offset";

/** An offset a request may claim: whole minutes within a day either way. */
export function parseOffset(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value.trim() === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && Math.abs(n) <= 14 * 60 ? n : null;
}
