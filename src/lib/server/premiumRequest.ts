import { SHARED_ANONYMOUS_ID } from "./identity.ts";
import { verifyAuthToken, type AuthClaims } from "./authToken.ts";
import { AUTH_TOKEN_HEADER } from "@/lib/account/shared";
import type { NextRequest } from "next/server";
import {
  FREE_ONLY_HEADER,
  PREMIUM_CLIENT_HEADER,
  REVENUECAT_USER_HEADER,
} from "@/lib/billing/config";
import {
  planInRevenueCat,
  revenueCatConfigured,
} from "@/lib/server/revenueCat";
import { bestTier, isPlanTier, PREMIUM_DAILY_PLAN_FROM, termsFor, type PlanTerms, type PlanTier } from "@/lib/billing/plans";
import { isScriptsApp, requestAppVersion } from "@/lib/appVersion";
import { readInvitePass } from "./inviteRewardStore.ts";
import { isStaffAccount } from "./staffGrant.ts";

export type RequestEntitlement = {
  /** Whose counters this request spends. */
  userId: string;
  /** Any paid plan. What every feature that is simply "paid or not" reads. */
  isPremium: boolean;
  /** Which plan, for what differs between them: daily minutes, chat limits, the library. */
  tier: PlanTier;
  terms: PlanTerms;
  /** True only when RevenueCat confirmed it, rather than the client claiming it. */
  verified: boolean;
  /** 운영자·점검 계정이라 프리미엄(server/staffGrant.ts, Vercel STAFF_PREMIUM). */
  staff?: boolean;
  /** 채팅을 숨기기 전부터 구독 중(lib/aiChat.ts). RevenueCat이 확인한 답에만 있다. */
  keepsChat?: boolean;
  /** 모의고사 분석을 빼기 전부터 구독 중(lib/exam/opic/access.ts). RevenueCat이 확인한 답에만 있다. */
  keepsMock?: boolean;
};

/**
 * Once builds that send their RevenueCat id are the ones in people's hands,
 * set REQUIRE_VERIFIED_PREMIUM=true and a bare `x-client-premium` header stops
 * being worth anything. Doing it before then would take premium away from
 * everyone still on an older build, so it is a switch rather than a rewrite.
 */
function requireVerified(): boolean {
  return process.env.REQUIRE_VERIFIED_PREMIUM?.trim() === "true";
}

/**
 * The plan the client says it is on. Builds before there were three plans send
 * "1", and the only plan there was then is premium; later builds send the
 * plan's name.
 */
function claimedTier(request: NextRequest): PlanTier {
  if (requireVerified()) return "free";
  const value = request.headers.get(PREMIUM_CLIENT_HEADER)?.trim();
  if (value === "1") return "premium";
  return isPlanTier(value) ? value : "free";
}

function withTier(userId: string, tier: PlanTier, verified: boolean, scriptsApp = false): RequestEntitlement {
  return { userId, isPremium: tier !== "free", tier, terms: termsFor(tier, Date.now(), PREMIUM_DAILY_PLAN_FROM, { scriptsApp }), verified };
}

export function revenueCatUserId(request: NextRequest): string | null {
  const value = request.headers.get(REVENUECAT_USER_HEADER)?.trim();
  // Long enough for RevenueCat's anonymous ids, short enough to not be a payload.
  if (!value || value.length > 128) return null;
  return value;
}

/**
 * 로그인한 사람이면 그 계정의 기록이 묶인 id. 기기마다 RevenueCat id가 달라도
 * 같은 계정이면 같은 기록을 읽게 하는 자리 — 사용량·지도·표현 장부가 전부
 * 이 id로 키를 잡는다(server/accountStore.ts가 첫 로그인 때 정함).
 */
export function requestAuth(request: NextRequest): AuthClaims | null {
  return verifyAuthToken(request.headers.get(AUTH_TOKEN_HEADER)?.trim());
}

/** Falls back to a client-set cookie, which is only as stable as the install. */
function cookieUserId(request: NextRequest): string {
  return request.cookies.get("ec_uid")?.value ?? SHARED_ANONYMOUS_ID;
}

/**
 * Who is asking, worked out without asking RevenueCat.
 *
 * The full resolve below makes a network call to learn whether someone has
 * paid. That is worth a round trip on a route that may refuse service, and pure
 * waste on one that only wants to count — it would put a call to RevenueCat in
 * front of every word lookup to learn something the counter never reads.
 */
export function requestUserId(request: NextRequest): string {
  const auth = requestAuth(request);
  if (auth) return auth.dataUserId;
  const appUserId = revenueCatUserId(request);
  return appUserId ? `rc:${appUserId}` : cookieUserId(request);
}

/**
 * Works out who is asking and whether they have paid.
 *
 * Prefers the RevenueCat subscriber id, because that is both an identity worth
 * keying usage on and something we can check against RevenueCat. Falls back to
 * the old cookie-and-header pair for builds that predate the id being sent.
 */
export async function resolveRequestEntitlement(
  request: NextRequest,
): Promise<RequestEntitlement> {
  const appUserId = revenueCatUserId(request);
  // 구독은 RevenueCat id로 묻고(로그인하면 앱이 계정 id로 RevenueCat에 로그인함),
  // 기록은 계정에 묶인 id로 센다.
  const userId = requestUserId(request);
  // 대본 앱(2.76~)의 무료는 대본만(plans.ts termsFor scriptsApp).
  const scriptsApp = isScriptsApp(requestAppVersion(request.headers));
  // 요금제를 팔지 않는 앱(iOS)은 누구나 무료 — 산 요금·초대 보상·운영자 모두 적용하지 않는다.
  if (request.headers.get(FREE_ONLY_HEADER) === "1") return withTier(userId, "free", true, scriptsApp);

  // 친구 초대 단계 보상(플러스 7일·프리미엄 30일)은 RevenueCat 밖에서 연 요금 — 산 요금과 높은 쪽.
  const accountId = requestAuth(request)?.accountId ?? null;
  const pass = accountId ? await readInvitePass(accountId).catch(() => null) : null;
  // 운영자·점검 계정(STAFF_PREMIUM)은 프리미엄 — 초대 보상처럼 산 요금과 높은 쪽(2026-11-02).
  const staff = await isStaffAccount(accountId).catch(() => false);
  const withPass = (tier: PlanTier) => bestTier([tier, ...(pass ? [pass.tier] : []), ...(staff ? (["premium"] as const) : [])]);

  if (appUserId && revenueCatConfigured()) {
    const plan = await planInRevenueCat(appUserId);
    if (plan !== null) return { ...withTier(userId, withPass(plan.tier), true, scriptsApp), staff, keepsChat: plan.keepsChat, keepsMock: plan.keepsMock };
    // RevenueCat could not be reached. Keep the id for counting, but fall
    // through to the claim rather than locking a subscriber out mid-outage.
    return { ...withTier(userId, withPass(claimedTier(request)), false, scriptsApp), staff };
  }

  // 웹(RevenueCat SDK 없음): 로그인한 계정 id로 묻는다. 앱에서 로그인하면 RevenueCat이 이 계정 id로
  // 묶이므로(billingService linkBillingAccount) 앱에서 산 구독을 웹에서 이어 쓴다. 웹에서는 팔지 않는다.
  // 계정 id로 묻을 수 있으면 앱이 보낸 요금 표시는 믿지 않는다(웹에서 머리를 바꿔 유료인 척 못 하게).
  if (accountId && revenueCatConfigured()) {
    const plan = await planInRevenueCat(accountId);
    if (plan !== null) return { ...withTier(userId, withPass(plan.tier), true, scriptsApp), staff, keepsChat: plan.keepsChat, keepsMock: plan.keepsMock };
    return { ...withTier(userId, withPass(claimedTier(request)), false, scriptsApp), staff };
  }

  return { ...withTier(userId, withPass(claimedTier(request)), false, scriptsApp), staff };
}
