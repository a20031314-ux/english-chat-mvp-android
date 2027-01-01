/**
 * Asks RevenueCat whether a subscriber really has the premium entitlement.
 *
 * The client used to be taken at its word: a request carrying `x-client-premium:
 * 1` was premium. That is fine while the only installs are on testers' phones
 * and worthless once the APK is public, because the header costs nothing to add
 * and what it unlocks — video preparation — is billed to us by the minute.
 *
 * Needs REVENUECAT_SECRET_KEY (a secret API key from the RevenueCat dashboard,
 * not the public SDK key the app ships with). Without it every lookup returns
 * "unknown" and the caller decides what to do, so the site keeps working before
 * the key is provisioned.
 */

import { CHAT_HIDDEN_FROM, MOCK_ANALYSIS_HIDDEN_FROM, isPlanTier, planFromSubscriber, subscribedBefore, type PlanTier } from "@/lib/billing/plans";
import { kvGetJson, kvSetJson } from "@/lib/server/kv";

/** Long enough to keep a busy session off the API, short enough that a
 *  cancellation is noticed the same day. */
const CACHE_TTL_SECONDS = 5 * 60;

const API_ROOT = "https://api.revenuecat.com/v1/subscribers";

function secretKey(): string | null {
  const key = process.env.REVENUECAT_SECRET_KEY?.trim();
  return key ? key : null;
}

export function revenueCatConfigured(): boolean {
  return secretKey() !== null;
}

type SubscriberResponse = {
  subscriber?: {
    entitlements?: Record<string, { expires_date?: string | null; product_identifier?: string | null }>;
    /** 구독마다 처음 산 때와 끝나는 때 — 채팅을 숨기기 전부터 구독 중이었는지(plans.ts). */
    subscriptions?: Record<string, { original_purchase_date?: string | null; expires_date?: string | null }>;
    /**
     * One-time purchases, keyed by store product id, each an array of the times
     * that product was bought. Subscriptions live in `entitlements`; consumables
     * only ever appear here, because RevenueCat does not track whether one has
     * been used up — that is the app's job.
     */
    non_subscriptions?: Record<
      string,
      { id?: string; purchase_date?: string }[]
    >;
  };
};

/** One consumable purchase, as much of it as crediting needs. */
export type NonSubscriptionPurchase = {
  /** RevenueCat's id for this transaction. What makes crediting idempotent. */
  transactionId: string;
  productId: string;
};

/** 산 요금과, 채팅(lib/aiChat.ts)·모의고사 분석(lib/exam/opic/access.ts)을 숨기기 전부터 구독 중인지. */
export type SubscriberPlan = { tier: PlanTier; keepsChat: boolean; keepsMock: boolean };

const NOTHING_BOUGHT: SubscriberPlan = { tier: "free", keepsChat: false, keepsMock: false };

function isSubscriberPlan(value: unknown): value is SubscriberPlan {
  const plan = value as Partial<SubscriberPlan> | null;
  return typeof plan === "object" && plan !== null && isPlanTier(plan.tier) && typeof plan.keepsChat === "boolean" && typeof plan.keepsMock === "boolean";
}

/**
 * The plan RevenueCat has on record, or null when we could not find out — no
 * key configured, or the API was unreachable. Null is deliberately not "free":
 * an outage on their side should not log every paying subscriber out of what
 * they bought.
 */
export async function planInRevenueCat(appUserId: string): Promise<SubscriberPlan | null> {
  const key = secretKey();
  if (!key || !appUserId) return null;

  const cacheKey = `rc:plan:${appUserId}`;
  const cached = await kvGetJson<SubscriberPlan>(cacheKey);
  if (isSubscriberPlan(cached)) return cached;

  try {
    const response = await fetch(
      `${API_ROOT}/${encodeURIComponent(appUserId)}`,
      {
        headers: { Authorization: `Bearer ${key}` },
        cache: "no-store",
      },
    );
    // An id RevenueCat has never seen is a real answer: nothing was bought.
    if (response.status === 404) {
      await kvSetJson(cacheKey, NOTHING_BOUGHT, CACHE_TTL_SECONDS);
      return NOTHING_BOUGHT;
    }
    if (!response.ok) {
      console.error("[revenuecat] lookup failed with", response.status);
      return null;
    }
    const body = (await response.json()) as SubscriberResponse;
    const tier = planFromSubscriber(body);
    const spans = Object.values(body.subscriber?.subscriptions ?? {}).map((one) => ({
      startedAt: one.original_purchase_date,
      expiresAt: one.expires_date,
    }));
    const keeps = (hiddenFrom: number) => tier !== "free" && subscribedBefore(hiddenFrom, spans);
    const plan: SubscriberPlan = { tier, keepsChat: keeps(CHAT_HIDDEN_FROM), keepsMock: keeps(MOCK_ANALYSIS_HIDDEN_FROM) };
    await kvSetJson(cacheKey, plan, CACHE_TTL_SECONDS);
    return plan;
  } catch (error) {
    console.error("[revenuecat] lookup threw", error);
    return null;
  }
}

/**
 * Every one-time purchase RevenueCat has on record for this subscriber.
 *
 * Null, not an empty list, when we could not find out — no key configured, or
 * the API was unreachable. The difference matters: an empty list means nothing
 * was bought, and null means we do not know, and crediting points off a guess
 * in either direction is worse than not crediting them yet.
 *
 * Deliberately uncached, unlike the entitlement lookup above. That one answers
 * "are they premium", which is fine to be five minutes stale; this one answers
 * "what have they paid for that we have not given them", and a purchase the
 * caller is standing in front of should not have to wait out a cache.
 */
export async function fetchNonSubscriptions(
  appUserId: string,
): Promise<NonSubscriptionPurchase[] | null> {
  const key = secretKey();
  if (!key || !appUserId) return null;

  try {
    const response = await fetch(
      `${API_ROOT}/${encodeURIComponent(appUserId)}`,
      { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" },
    );
    // An id RevenueCat has never seen has bought nothing, which is an answer.
    if (response.status === 404) return [];
    if (!response.ok) {
      console.error("[revenuecat] purchases lookup failed with", response.status);
      return null;
    }
    const body = (await response.json()) as SubscriberResponse;
    const byProduct = body.subscriber?.non_subscriptions ?? {};
    const purchases: NonSubscriptionPurchase[] = [];
    for (const [productId, entries] of Object.entries(byProduct)) {
      for (const entry of entries ?? []) {
        // Without an id there is nothing to make crediting idempotent against,
        // so such a row is skipped rather than credited once per sync forever.
        if (typeof entry?.id !== "string" || !entry.id) continue;
        purchases.push({ transactionId: entry.id, productId });
      }
    }
    return purchases;
  } catch (error) {
    console.error("[revenuecat] purchases lookup threw", error);
    return null;
  }
}
