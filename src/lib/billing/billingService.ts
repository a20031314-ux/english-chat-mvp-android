import { setChatKept } from "@/lib/aiChat";
import { Capacitor } from "@capacitor/core";
import { otherStoreName, purchasesAvailable } from "@/lib/platform";
import {
  PRODUCT_CATEGORY,
  Purchases,
  type CustomerInfo,
  type PurchasesPackage,
  type PurchasesStoreProduct,
  type SubscriptionOption,
} from "@revenuecat/purchases-capacitor";
import { apiUrl } from "@/lib/apiBase";
import { readAuthToken } from "@/lib/account/session";
import { AUTH_TOKEN_HEADER } from "@/lib/account/shared";
import { APP_VERSION_HEADER, appVersion } from "@/lib/appVersion";
import { POINT_BUNDLES } from "@/lib/billing/cost";
import {
  FREE_ONLY_HEADER,
  PREMIUM_CACHE_STORAGE_KEY,
  PREMIUM_CLIENT_HEADER,
  PREMIUM_ENTITLEMENT_ID,
  PREMIUM_MONTHLY_PRODUCT_ID,
  REVENUECAT_USER_HEADER,
} from "./config";
import {
  PLAN_PRODUCT_IDS,
  TZ_OFFSET_HEADER,
  isPlanTier,
  CHAT_HIDDEN_FROM,
  subscribedBefore,
  tierForProduct,
  type PlanTier,
} from "./plans";

export type BillingInitResult = {
  isPremium: boolean;
  isNative: boolean;
};

export type PurchaseFlowResult =
  | { status: "success"; isPremium: true }
  | { status: "cancelled" }
  | { status: "error"; message?: string };

export type RestoreFlowResult =
  | { status: "restored"; isPremium: true }
  | { status: "not_found" }
  | { status: "error"; message?: string };

const BILLING_CONFIGURE_TIMEOUT_MS = 20_000;
const BILLING_FETCH_TIMEOUT_MS = 30_000;
const BILLING_PURCHASE_TIMEOUT_MS = 120_000;

async function withBillingTimeout<T>(
  label: string,
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(new Error(`BILLING_TIMEOUT:${label}`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

type PurchaseTarget =
  | { kind: "package"; value: PurchasesPackage }
  | { kind: "subscriptionOption"; value: SubscriptionOption }
  | { kind: "product"; value: PurchasesStoreProduct };

export type BillingStepListener = (step: string) => void;

export type BillingReadyResult = {
  ready: boolean;
  step: string;
  reason: string | null;
};

function formatBillingError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    if (typeof record.message === "string" && record.message) {
      return record.message;
    }
    if (typeof record.errorMessage === "string" && record.errorMessage) {
      return record.errorMessage;
    }
    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }
  return String(error);
}

function reportStep(onStep: BillingStepListener | undefined, step: string): void {
  if (onStep) {
    onStep(step);
  }
}

function isDevPremiumOverrideEnabled(): boolean {
  return process.env.NEXT_PUBLIC_BILLING_DEV_PREMIUM === "true";
}

/** localhost `next dev` only — never shipped in production builds. */
export function isLocalPlanDebugEnabled(): boolean {
  return process.env.NODE_ENV === "development";
}

export function isBillingNativePlatform(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return Capacitor.isNativePlatform();
}

/** 서버가 운영자·점검 계정이라고 한 이 폰(/api/entitlement grant "staff", 2026-11-02) — RevenueCat이 무료여도 프리미엄. */
const STAFF_GRANT_STORAGE_KEY = "ec_staff_grant";

function readStaffGrant(): boolean {
  try {
    return typeof window !== "undefined" && purchasesAvailable() && window.localStorage.getItem(STAFF_GRANT_STORAGE_KEY) === "premium";
  } catch {
    return false;
  }
}

export function readCachedPremium(): boolean {
  // 요금제를 팔지 않는 앱(platform.ts)은 누구나 무료.
  if (typeof window === "undefined" || !purchasesAvailable()) {
    return false;
  }
  if (isDevPremiumOverrideEnabled() || readStaffGrant()) {
    return true;
  }
  try {
    return window.localStorage.getItem(PREMIUM_CACHE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeCachedPremium(isPremium: boolean): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(PREMIUM_CACHE_STORAGE_KEY, isPremium ? "1" : "0");
  } catch {
    // ignore
  }
  if (!isPremium) setChatKept(false);
}

export function isPremiumFromCustomerInfo(customerInfo: CustomerInfo): boolean {
  return customerInfo.entitlements.active[PREMIUM_ENTITLEMENT_ID] !== undefined;
}

const PLAN_TIER_STORAGE_KEY = "ec_plan_tier";

/**
 * Which of the three plans the active entitlement came from (plans.ts). Every
 * plan unlocks the same entitlement; the product behind it tells them apart,
 * and one this build does not know is premium, the only plan there used to be.
 */
export function tierFromCustomerInfo(customerInfo: CustomerInfo): PlanTier {
  const active = customerInfo.entitlements.active[PREMIUM_ENTITLEMENT_ID];
  if (!active) return "free";
  return tierForProduct(active.productIdentifier) ?? "premium";
}

/** The plan last seen, for the screens and for the header the server reads when RevenueCat is unreachable. */
export function readCachedTier(): PlanTier {
  if (readStaffGrant()) return "premium";
  if (!readCachedPremium()) return "free";
  try {
    const stored = typeof window === "undefined" ? null : window.localStorage.getItem(PLAN_TIER_STORAGE_KEY);
    return isPlanTier(stored) && stored !== "free" ? stored : "premium";
  } catch {
    return "premium";
  }
}

/** 채팅을 숨기기 전부터 구독 중인지(lib/aiChat.ts) — 지금 구독이 살아 있을 때만. */
function keepsChatFromCustomerInfo(customerInfo: CustomerInfo): boolean {
  if (!isPremiumFromCustomerInfo(customerInfo)) return false;
  return subscribedBefore(
    CHAT_HIDDEN_FROM,
    Object.values(customerInfo.subscriptionsByProductIdentifier ?? {}).map((one) => ({
      startedAt: one.originalPurchaseDate,
      expiresAt: one.expiresDate,
    })),
  );
}

function rememberCustomerInfo(customerInfo: CustomerInfo): boolean {
  const isPremium = purchasesAvailable() && isPremiumFromCustomerInfo(customerInfo);
  writeCachedPremium(isPremium);
  setChatKept(isPremium && keepsChatFromCustomerInfo(customerInfo));
  try {
    window.localStorage.setItem(PLAN_TIER_STORAGE_KEY, tierFromCustomerInfo(customerInfo));
  } catch {
    // ignore
  }
  return isPremium || readStaffGrant();
}

/**
 * 로그인한 계정이 운영자·점검 계정인지 서버에 묻고 이 폰에 남긴다(server/staffGrant.ts). 로그아웃하거나 목록에서 빠지면 지움.
 * 서버 한도는 서버가 따로 지키니, 여기서는 화면(잠금·광고)만 프리미엄으로 맞춘다.
 */
export async function refreshStaffGrant(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const clear = () => {
    try {
      window.localStorage.removeItem(STAFF_GRANT_STORAGE_KEY);
    } catch {
      // ignore
    }
    return false;
  };
  if (!readAuthToken()) return clear();
  try {
    const response = await fetch(apiUrl("/api/entitlement"), { headers: entitlementHeaders() });
    if (!response.ok) return readStaffGrant();
    const data = (await response.json()) as { grant?: unknown };
    if (data.grant !== "staff") return clear();
    window.localStorage.setItem(STAFF_GRANT_STORAGE_KEY, "premium");
    return true;
  } catch {
    return readStaffGrant();
  }
}

function getRevenueCatApiKey(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  const platform = Capacitor.getPlatform();
  if (platform === "android") {
    return process.env.NEXT_PUBLIC_REVENUECAT_ANDROID_API_KEY?.trim() || null;
  }
  if (platform === "ios") {
    return process.env.NEXT_PUBLIC_REVENUECAT_IOS_API_KEY?.trim() || null;
  }
  return null;
}

/**
 * Never return the Capacitor plugin object from an `async` function.
 * Promise resolution treats plugin Proxies as thenables (via `.then`) and
 * hangs forever waiting for a native method named "then".
 */
function getPurchasesPlugin() {
  if (!isBillingNativePlatform()) {
    return null;
  }
  if (!Capacitor.isPluginAvailable("Purchases")) {
    return null;
  }
  return Purchases;
}

let configurePromise: Promise<void> | null = null;
let lastConfigureStep = "IDLE";
let lastConfigureError: string | null = null;

export function resetBillingConfigure(): void {
  configurePromise = null;
}

/**
 * The RevenueCat subscriber id for this install, remembered once billing has
 * configured. The server uses it to ask RevenueCat what this user actually
 * bought, rather than believing a header, and counts usage against it.
 */
let cachedAppUserId: string | null = null;
/** 이 앱의 사용자 id를 물어봤는지(못 받았어도 참). */
let identityAsked = false;
const identityListeners = new Set<() => void>();
function noteIdentity(id: string | null): void {
  cachedAppUserId = id;
  identityAsked = true;
  for (const listener of identityListeners) listener();
}

/**
 * 서버 기록을 누구 것으로 읽는지. 앱을 켠 직후 RevenueCat이 id를 주기 전에는 null — 그때 기록을 물으면 401이라
 * 배우던 사람도 처음 온 사람으로 보인다. 첫 화면에서 기록을 읽는 곳은 null이면 기다리고, 값이 바뀌면 다시 읽는다(useIdentity.ts).
 */
export function readIdentity(): string | null {
  if (readAuthToken()) return "account";
  if (!isBillingNativePlatform()) return "web";
  return cachedAppUserId ?? (identityAsked ? "none" : null);
}
export function subscribeIdentity(listener: () => void): () => void {
  identityListeners.add(listener);
  return () => identityListeners.delete(listener);
}

/** Headers that tell the API who is asking. Safe to call before billing is ready. */
export function entitlementHeaders(isPremium?: boolean): Record<string, string> {
  const headers: Record<string, string> = {};
  // The plan's name rather than "1", so a server that cannot reach RevenueCat
  // still gives 3,900 won what 3,900 won buys.
  if (!purchasesAvailable()) headers[FREE_ONLY_HEADER] = "1";
  else if (isPremium) {
    const tier = readCachedTier();
    headers[PREMIUM_CLIENT_HEADER] = tier === "free" ? "premium" : tier;
  }
  // So daily allowances reset at the learner's midnight, not the server's.
  if (typeof Date !== "undefined") headers[TZ_OFFSET_HEADER] = String(-new Date().getTimezoneOffset());
  if (cachedAppUserId) headers[REVENUECAT_USER_HEADER] = cachedAppUserId;
  // 로그인했으면 서버가 계정에 묶인 기록으로 센다(server/premiumRequest.ts).
  const authToken = readAuthToken();
  if (authToken) headers[AUTH_TOKEN_HEADER] = authToken;
  // Every caller that talks to the API comes through here, so the build says
  // which one it is exactly once rather than at each fetch.
  const version = appVersion();
  if (version) headers[APP_VERSION_HEADER] = version;
  return headers;
}

async function ensureConfigured(onStep?: BillingStepListener): Promise<boolean> {
  if (!isBillingNativePlatform()) {
    lastConfigureStep = "NOT_NATIVE";
    lastConfigureError = "NOT_NATIVE";
    return false;
  }

  const apiKey = getRevenueCatApiKey();
  if (!apiKey) {
    lastConfigureError = "NO_API_KEY";
    noteIdentity(null);
    reportStep(onStep, "NO_API_KEY");
    console.warn("[billing] RevenueCat API key missing for this platform.");
    return false;
  }

  if (!configurePromise) {
    configurePromise = (async () => {
      lastConfigureStep = "CHECKING_PLUGIN";
      reportStep(onStep, "CHECKING_PLUGIN");
      const plugin = getPurchasesPlugin();
      if (!plugin) {
        lastConfigureError = "PLUGIN_UNAVAILABLE";
        throw new Error("Purchases plugin unavailable");
      }

      lastConfigureStep = "CALLING_CONFIGURE";
      lastConfigureError = null;
      reportStep(onStep, "CALLING_CONFIGURE");
      await withBillingTimeout(
        "configure",
        plugin.configure({ apiKey }),
        BILLING_CONFIGURE_TIMEOUT_MS,
      );
      lastConfigureStep = "CONFIGURED";
      lastConfigureError = null;
      try {
        const { appUserID } = await plugin.getAppUserID();
        noteIdentity(appUserID?.trim() || null);
      } catch (error) {
        noteIdentity(null);
        console.warn("[billing] could not read the RevenueCat user id", error);
      }
    })();
  }

  try {
    await configurePromise;
    reportStep(onStep, "CONFIGURED");
    return true;
  } catch (error) {
    lastConfigureStep = "CONFIGURE_FAILED";
    lastConfigureError = formatBillingError(error);
    reportStep(onStep, `CONFIGURE_FAILED:${lastConfigureError}`);
    console.error("[billing] configure failed", error);
    if (!cachedAppUserId) noteIdentity(null);
    configurePromise = null;
    return false;
  }
}

/**
 * 로그인하면 RevenueCat도 계정 id로 로그인한다. 이 기기의 익명 사용자가 산 구독·
 * 포인트는 RevenueCat이 계정으로 옮기고, 다른 기기에서 같은 계정으로 로그인하면
 * 같은 구독이 보인다. 실패해도 로그인 자체는 그대로 둔다(익명 id로 계속 셈).
 */
export async function linkBillingAccount(accountId: string): Promise<void> {
  // 웹: 서버가 계정 id로 앱에서 산 구독을 확인해 준다.
  if (!isBillingNativePlatform()) {
    await fetchPlanFromServer().catch(() => {});
    return;
  }
  if (!(await ensureConfigured())) return;
  const plugin = getPurchasesPlugin();
  if (!plugin) return;
  try {
    const { customerInfo } = await withBillingTimeout(
      "logIn",
      plugin.logIn({ appUserID: accountId }),
      BILLING_CONFIGURE_TIMEOUT_MS,
    );
    rememberCustomerInfo(customerInfo);
    const { appUserID } = await plugin.getAppUserID();
    noteIdentity(appUserID?.trim() || cachedAppUserId);
  } catch (error) {
    console.warn("[billing] RevenueCat logIn failed", error);
  }
}

/** 로그아웃·계정 삭제 뒤: RevenueCat을 새 익명 사용자로. 다시 로그인하면 구독이 돌아온다. */
export async function unlinkBillingAccount(): Promise<void> {
  if (!isBillingNativePlatform()) {
    writeCachedPremium(false);
    return;
  }
  if (!(await ensureConfigured())) return;
  const plugin = getPurchasesPlugin();
  if (!plugin) return;
  try {
    const { customerInfo } = await withBillingTimeout("logOut", plugin.logOut(), BILLING_CONFIGURE_TIMEOUT_MS);
    rememberCustomerInfo(customerInfo);
    const { appUserID } = await plugin.getAppUserID();
    noteIdentity(appUserID?.trim() || null);
  } catch (error) {
    // 이미 익명이면 RevenueCat이 오류를 낸다 — 그대로 두면 된다.
    console.warn("[billing] RevenueCat logOut failed", error);
  }
}

/** Wait until RevenueCat Purchases.configure() has completed. Safe to call before purchase. */
export async function ensureBillingReady(
  onStep?: BillingStepListener,
): Promise<BillingReadyResult> {
  if (isDevPremiumOverrideEnabled()) {
    return { ready: true, step: "DEV_OVERRIDE", reason: null };
  }
  if (!isBillingNativePlatform()) {
    return { ready: false, step: "NOT_NATIVE", reason: "NOT_NATIVE" };
  }
  const ready = await ensureConfigured(onStep);
  return {
    ready,
    step: lastConfigureStep,
    reason: lastConfigureError,
  };
}

export async function initializeBilling(): Promise<BillingInitResult> {
  if (isDevPremiumOverrideEnabled()) {
    writeCachedPremium(true);
    return { isPremium: true, isNative: isBillingNativePlatform() };
  }

  if (!isBillingNativePlatform()) {
    // 웹: 산 곳(앱)의 구독을 서버가 계정으로 확인해 준다. 우선 기억한 값, 뒤에서 새로.
    const cached = readCachedPremium();
    void fetchPlanFromServer().catch(() => {});
    return { isPremium: cached, isNative: false };
  }

  const ready = await ensureConfigured();
  if (!ready) {
    const cached = readCachedPremium();
    return { isPremium: cached, isNative: true };
  }

  const cached = readCachedPremium();
  void fetchPremiumFromRevenueCat().catch((error) => {
    console.error("[billing] background premium refresh failed", error);
  });
  return { isPremium: cached, isNative: true };
}

/**
 * 웹에서 요금 알기: 서버(/api/entitlement)가 로그인한 계정 id로 RevenueCat에 물어 본 값.
 * 서버가 확인한 답(premiumSource "revenuecat")만 기억한다. 로그인 안 했으면 무료.
 */
export async function fetchPlanFromServer(): Promise<boolean> {
  if (!readAuthToken()) {
    writeCachedPremium(false);
    return false;
  }
  const response = await fetch(apiUrl("/api/entitlement"), { headers: entitlementHeaders() });
  if (!response.ok) return readCachedPremium();
  const data = (await response.json()) as { tier?: unknown; premiumSource?: unknown; grant?: unknown; keepsChat?: unknown };
  try {
    if (data.grant === "staff") window.localStorage.setItem(STAFF_GRANT_STORAGE_KEY, "premium");
    else window.localStorage.removeItem(STAFF_GRANT_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (data.premiumSource === "revenuecat") setChatKept(data.keepsChat === true);
  if (data.grant === "staff") return true;
  if (data.premiumSource !== "revenuecat" || !isPlanTier(data.tier)) return readCachedPremium();
  const isPremium = data.tier !== "free";
  writeCachedPremium(isPremium);
  try {
    window.localStorage.setItem(PLAN_TIER_STORAGE_KEY, data.tier);
  } catch {
    // ignore
  }
  return isPremium;
}

/**
 * 서버가 아는 포인트 잔액(소수, 2026-10-23 쓴 만큼 깎기). 유료면 월 지급분 + 산 포인트 + 꺼내 두고 남은 부분,
 * 무료면 평생 통화 체험분. 못 알아내면 null — 화면은 기기 기록으로 보여 준다.
 */
export async function fetchPointBalance(): Promise<number | null> {
  try {
    const response = await fetch(apiUrl("/api/entitlement"), { headers: entitlementHeaders(readCachedPremium()) });
    if (!response.ok) return null;
    const data = (await response.json()) as { callPointsLeft?: unknown };
    return typeof data.callPointsLeft === "number" ? data.callPointsLeft : null;
  } catch {
    return null;
  }
}

export async function fetchPremiumFromRevenueCat(): Promise<boolean> {
  if (!isBillingNativePlatform()) {
    return fetchPlanFromServer().catch(() => readCachedPremium());
  }

  // 결제(RevenueCat)를 못 쓰는 폰(시험 앱 껍데기 등)도 운영자·점검 계정은 서버에 묻는다.
  const staffOr = async () => (await refreshStaffGrant()) || readCachedPremium();
  const ready = await ensureConfigured();
  if (!ready) {
    return staffOr();
  }

  try {
    const plugin = getPurchasesPlugin();
    if (!plugin) {
      return staffOr();
    }
    const { customerInfo } = await withBillingTimeout(
      "getCustomerInfo",
      plugin.getCustomerInfo(),
      BILLING_FETCH_TIMEOUT_MS,
    );
    const paid = rememberCustomerInfo(customerInfo);
    return paid || (await refreshStaffGrant());
  } catch (error) {
    console.error("[billing] getCustomerInfo failed", error);
    return staffOr();
  }
}

/**
 * What the subscription costs, in the buyer's own currency, as the store says it.
 *
 * The paywall used to carry the price in its copy — "₩9,900" in English and
 * Spanish too, and "₩4,900" left behind in eleven generated locales — so a
 * learner in the US read won on the button and dollars on Play's sheet. The
 * store knows the price for this person's country; the button asks it.
 * Null when the store cannot be asked (web, a timeout), and the button then
 * names no price rather than an invented one.
 */
export async function fetchMonthlyPriceLabel(): Promise<string | null> {
  try {
    const target = await findMonthlyPurchaseTarget();
    if (!target) return null;
    if (target.kind === "package") return target.value.product.priceString || null;
    if (target.kind === "product") return target.value.priceString || null;
    const option = target.value;
    return option.fullPricePhase?.price?.formatted || option.pricingPhases?.[0]?.price?.formatted || null;
  } catch {
    return null;
  }
}

async function findMonthlyPurchaseTarget(
  onStep?: BillingStepListener,
): Promise<PurchaseTarget | null> {
  if (!isBillingNativePlatform()) {
    return null;
  }

  reportStep(onStep, "CONFIGURING");
  const ready = await ensureConfigured();
  if (!ready) {
    reportStep(onStep, "CONFIGURE_FAILED");
    return null;
  }

  const plugin = getPurchasesPlugin();
  if (!plugin) {
    return null;
  }

  try {
    reportStep(onStep, "FETCHING_OFFERINGS");
    const offerings = await withBillingTimeout(
      "getOfferings",
      plugin.getOfferings(),
      BILLING_FETCH_TIMEOUT_MS,
    );
    const current = offerings.current;
    if (current) {
      const fromPackages = current.availablePackages.find(
        (pkg) =>
          pkg.product.identifier === PREMIUM_MONTHLY_PRODUCT_ID ||
          pkg.identifier === PREMIUM_MONTHLY_PRODUCT_ID,
      );
      if (fromPackages) {
        reportStep(onStep, "OFFERING_PACKAGE_FOUND");
        return { kind: "package", value: fromPackages };
      }

      if (current.monthly) {
        reportStep(onStep, "OFFERING_MONTHLY_FOUND");
        return { kind: "package", value: current.monthly };
      }

      const firstPackage = current.availablePackages[0];
      if (firstPackage) {
        reportStep(onStep, "OFFERING_FIRST_FOUND");
        return { kind: "package", value: firstPackage };
      }
    }
    reportStep(onStep, "NO_CURRENT_OFFERING");
  } catch (error) {
    reportStep(onStep, "OFFERINGS_ERROR");
    console.error("[billing] getOfferings failed", error);
  }

  try {
    reportStep(onStep, "FETCHING_PRODUCTS");
    const { products } = await withBillingTimeout(
      "getProducts",
      plugin.getProducts({
        productIdentifiers: [PREMIUM_MONTHLY_PRODUCT_ID],
      }),
      BILLING_FETCH_TIMEOUT_MS,
    );
    const product =
      products.find((item) => item.identifier === PREMIUM_MONTHLY_PRODUCT_ID) ??
      products[0];
    if (!product) {
      reportStep(onStep, "NO_PRODUCT_RETURNED");
      return null;
    }

    if (product.defaultOption) {
      reportStep(onStep, "PRODUCT_OPTION_FOUND");
      return { kind: "subscriptionOption", value: product.defaultOption };
    }

    reportStep(onStep, "PRODUCT_FOUND");
    return { kind: "product", value: product };
  } catch (error) {
    console.error("[billing] getProducts failed", error);
    return null;
  }
}

export type PlanOffer = {
  tier: Exclude<PlanTier, "free">;
  /** The store's own formatted price for this person's country. */
  priceLabel: string | null;
};

/** The package that sells a plan in the current offering, matched on the product id without its base plan. */
function packageForTier(packages: PurchasesPackage[], tier: Exclude<PlanTier, "free">): PurchasesPackage | null {
  const wanted = PLAN_PRODUCT_IDS[tier];
  return (
    packages.find(
      (pkg) => pkg.product.identifier.split(":")[0] === wanted || pkg.identifier === wanted,
    ) ?? null
  );
}

/**
 * The plans this store sells, cheapest first, as the store prices them.
 *
 * A plan whose product is not in the current offering is left out rather than
 * shown at a price made up here — before the 3,900 and 5,500 won products are
 * created in Play and attached in RevenueCat, the screen shows premium alone,
 * the way it always has.
 */
/**
 * 파는 묶음의 패키지. RevenueCat이 기본 묶음(current)을 비워 줄 때가 있어서(2026-10-23 아이폰 TestFlight 진단:
 * 대시보드에서 current가 기본인데 앱에는 `offering -`, 그래서 라이트·플러스가 안 보임) 이름이 current인 묶음,
 * 그다음 모든 묶음의 패키지를 차례로 본다.
 */
function offeredPackages(offerings: { current?: { availablePackages: PurchasesPackage[] } | null; all?: Record<string, { availablePackages: PurchasesPackage[] }> } | null | undefined): PurchasesPackage[] {
  if (!offerings) return [];
  const current = offerings.current?.availablePackages ?? [];
  if (current.length) return current;
  const named = offerings.all?.current?.availablePackages ?? [];
  if (named.length) return named;
  return Object.values(offerings.all ?? {}).flatMap((offering) => offering.availablePackages ?? []);
}

/** 묶음에 없을 때 스토어에 직접 묻는 요금제 상품(라이트·플러스). */
async function storeProductForTier(tier: Exclude<PlanTier, "free">): Promise<PurchasesStoreProduct | null> {
  const plugin = getPurchasesPlugin();
  if (!plugin) return null;
  try {
    const wanted = PLAN_PRODUCT_IDS[tier];
    const { products } = await withBillingTimeout(
      "getProducts",
      plugin.getProducts({ productIdentifiers: [wanted] }),
      BILLING_FETCH_TIMEOUT_MS,
    );
    return products.find((item) => item.identifier.split(":")[0] === wanted) ?? null;
  } catch (error) {
    console.error("[billing] getProducts for plan failed", tier, error);
    return null;
  }
}

export async function fetchPlanOffers(): Promise<PlanOffer[]> {
  if (!isBillingNativePlatform()) return [];
  if (!(await ensureConfigured())) return [];
  const plugin = getPurchasesPlugin();
  if (!plugin) return [];
  try {
    const offerings = await withBillingTimeout("getOfferings", plugin.getOfferings(), BILLING_FETCH_TIMEOUT_MS);
    const packages = offeredPackages(offerings);
    const offers: PlanOffer[] = [];
    for (const tier of ["script", "lite", "plus"] as const) {
      const pkg = packageForTier(packages, tier);
      if (pkg) {
        offers.push({ tier, priceLabel: pkg.product.priceString || null });
        continue;
      }
      const product = await storeProductForTier(tier);
      if (product) offers.push({ tier, priceLabel: product.priceString || null });
    }
    offers.push({ tier: "premium", priceLabel: await fetchMonthlyPriceLabel() });
    return offers;
  } catch (error) {
    console.error("[billing] fetchPlanOffers failed", error);
    return [{ tier: "premium", priceLabel: await fetchMonthlyPriceLabel() }];
  }
}

/**
 * The plan this account is subscribed to right now: the product id (as Play's,
 * for a change of plan) and the store it was bought in. RevenueCat points the
 * entitlement at this device's store when there is one in both.
 */
async function currentPlan(): Promise<{ product: string | null; store: string | null }> {
  const plugin = getPurchasesPlugin();
  if (!plugin) return { product: null, store: null };
  try {
    const { customerInfo } = await withBillingTimeout("getCustomerInfo", plugin.getCustomerInfo(), BILLING_FETCH_TIMEOUT_MS);
    const active = customerInfo.entitlements.active[PREMIUM_ENTITLEMENT_ID];
    return {
      product: active?.productIdentifier ? active.productIdentifier.split(":")[0]! : null,
      store: active?.store ?? null,
    };
  } catch {
    return { product: null, store: null };
  }
}

/** A purchase refused because the subscription lives in the other store; the message carries that store's name. */
export const OTHER_STORE_PREFIX = "OTHER_STORE:";

function isPurchaseCancelledError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const record = error as { code?: string; userCancelled?: boolean | null };
  if (record.userCancelled === true) {
    return true;
  }
  return record.code === "1" || record.code === "PURCHASE_CANCELLED_ERROR";
}

export async function purchaseMonthlyPremium(
  onStep?: BillingStepListener,
  tier: Exclude<PlanTier, "free"> = "premium",
): Promise<PurchaseFlowResult> {
  if (!isBillingNativePlatform()) {
    return { status: "error", message: "NOT_NATIVE" };
  }

  // Premium keeps the lookup it has always had, offering fallbacks and all; a
  // newer plan is bought only through its own package.
  let purchaseTarget: PurchaseTarget | null = null;
  if (tier === "premium") {
    purchaseTarget = await findMonthlyPurchaseTarget(onStep);
  } else if (await ensureConfigured()) {
    const plugin = getPurchasesPlugin();
    try {
      const offerings = plugin
        ? await withBillingTimeout("getOfferings", plugin.getOfferings(), BILLING_FETCH_TIMEOUT_MS)
        : null;
      const pkg = packageForTier(offeredPackages(offerings), tier);
      if (pkg) purchaseTarget = { kind: "package", value: pkg };
    } catch (error) {
      console.error("[billing] getOfferings failed", error);
    }
    if (!purchaseTarget) {
      const product = await storeProductForTier(tier);
      if (product) purchaseTarget = { kind: "product", value: product };
    }
  }
  if (!purchaseTarget) {
    return { status: "error", message: "NO_PACKAGE" };
  }

  // Moving between plans replaces the subscription in Play rather than adding
  // a second one beside it, which would bill both.
  const { product: oldProduct, store: oldStore } = await currentPlan();
  // 다른 스토어(아이폰에서 Play, 안드로이드에서 App Store) 구독이 살아 있으면 여기서 사지 않는다 — 두 스토어가
  // 따로 청구해 이중 결제가 된다. 바꾸거나 해지하는 건 처음 산 스토어에서(platform.ts otherStoreName).
  const otherStore = otherStoreName(oldStore);
  if (otherStore) {
    return { status: "error", message: `${OTHER_STORE_PREFIX}${otherStore}` };
  }
  const wantedProduct = PLAN_PRODUCT_IDS[tier];
  if (oldProduct === wantedProduct) {
    return { status: "success", isPremium: true };
  }
  // Only a plan of ours can be replaced; a promotional grant has no Play subscription behind it.
  const changeInfo = oldProduct && tierForProduct(oldProduct) ? { storeProductChangeInfo: { oldProductIdentifier: oldProduct } } : {};

  try {
    reportStep(onStep, "OPENING_PLAY_DIALOG");
    const plugin = getPurchasesPlugin();
    if (!plugin) {
      return { status: "error", message: "PLUGIN_UNAVAILABLE" };
    }

    let customerInfo: CustomerInfo;
    if (purchaseTarget.kind === "package") {
      const result = await withBillingTimeout(
        "purchasePackage",
        plugin.purchasePackage({
          aPackage: purchaseTarget.value,
          ...changeInfo,
        }),
        BILLING_PURCHASE_TIMEOUT_MS,
      );
      customerInfo = result.customerInfo;
    } else if (purchaseTarget.kind === "subscriptionOption") {
      const result = await withBillingTimeout(
        "purchaseSubscriptionOption",
        plugin.purchaseSubscriptionOption({
          subscriptionOption: purchaseTarget.value,
          ...changeInfo,
        }),
        BILLING_PURCHASE_TIMEOUT_MS,
      );
      customerInfo = result.customerInfo;
    } else {
      const result = await withBillingTimeout(
        "purchaseStoreProduct",
        plugin.purchaseStoreProduct({
          product: purchaseTarget.value,
          // 묶음 없이 스토어 상품으로 살 때도 안드로이드는 지금 구독을 바꾸게(새로 하나 더 사서 이중 청구되지 않게).
          ...changeInfo,
        }),
        BILLING_PURCHASE_TIMEOUT_MS,
      );
      customerInfo = result.customerInfo;
    }
    const isPremium = rememberCustomerInfo(customerInfo);
    if (isPremium) {
      return { status: "success", isPremium: true };
    }
    return { status: "error", message: "ENTITLEMENT_INACTIVE" };
  } catch (error) {
    if (isPurchaseCancelledError(error)) {
      return { status: "cancelled" };
    }
    const message =
      error instanceof Error && error.message.startsWith("BILLING_TIMEOUT:")
        ? error.message
        : undefined;
    console.error("[billing] purchase failed", error);
    return { status: "error", message };
  }
}

export async function restorePremiumPurchases(): Promise<RestoreFlowResult> {
  if (!isBillingNativePlatform()) {
    return { status: "error", message: "NOT_NATIVE" };
  }

  const ready = await ensureConfigured();
  if (!ready) {
    return { status: "error" };
  }

  try {
    const plugin = getPurchasesPlugin();
    if (!plugin) {
      return { status: "error" };
    }

    const { customerInfo } = await withBillingTimeout(
      "restorePurchases",
      plugin.restorePurchases(),
      BILLING_FETCH_TIMEOUT_MS,
    );
    const isPremium = rememberCustomerInfo(customerInfo);
    if (isPremium) {
      return { status: "restored", isPremium: true };
    }
    return { status: "not_found" };
  } catch (error) {
    console.error("[billing] restore failed", error);
    return { status: "error" };
  }
}

export type PointBundleOffer = {
  productId: string;
  points: number;
  /** The store's own formatted price. Never a figure written into the app. */
  priceLabel: string;
};

export type PointPurchaseResult =
  | { status: "success"; creditedPoints: number; purchasedPoints: number }
  | { status: "cancelled" }
  | { status: "error"; message?: string };

/**
 * The point bundles, as the store describes them.
 *
 * Prices come back from Play rather than from POINT_BUNDLES, which holds what
 * we intend to charge, not what a given person in a given country is actually
 * shown. The subscription's paywall learned this the hard way by hard-coding
 * "9,900원" into copy while the console charged 4,900.
 *
 * A bundle the store does not return is dropped rather than shown at a price we
 * made up: almost always a product id that exists here and not in the console.
 */
export async function fetchPointBundles(): Promise<PointBundleOffer[]> {
  if (!isBillingNativePlatform()) return [];
  const plugin = getPurchasesPlugin();
  if (!plugin) return [];
  try {
    const { products } = await withBillingTimeout(
      "getProducts",
      plugin.getProducts({
        productIdentifiers: POINT_BUNDLES.map((bundle) => bundle.productId),
        // These are consumables, not subscriptions. Asking for the wrong
        // category is how a correctly configured product comes back as nothing.
        type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
      }),
      BILLING_FETCH_TIMEOUT_MS,
    );
    const offers: PointBundleOffer[] = [];
    for (const bundle of POINT_BUNDLES) {
      const product = products.find(
        (item) => item.identifier === bundle.productId,
      );
      if (!product) {
        console.error("[billing] point bundle missing from store", bundle.productId);
        continue;
      }
      offers.push({
        productId: bundle.productId,
        points: bundle.points,
        priceLabel: product.priceString,
      });
    }
    return offers;
  } catch (error) {
    console.error("[billing] fetchPointBundles failed", error);
    return [];
  }
}

/**
 * Buy a bundle, then have the server work out what that is worth.
 *
 * The purchase and the balance are two separate facts. Play says the money
 * moved; only the server, asking RevenueCat over a secret key, decides that a
 * balance goes up — the app never tells it how many points to add, because an
 * app that could would be a way to mint them.
 *
 * A sync that fails after a successful purchase is not a lost purchase. The
 * receipt stays on RevenueCat's record and the next sync credits it, which is
 * the whole reason crediting is keyed on the transaction rather than the call.
 */
export async function purchasePointBundle(
  productId: string,
): Promise<PointPurchaseResult> {
  if (!isBillingNativePlatform()) {
    return { status: "error", message: "NOT_NATIVE" };
  }
  const plugin = getPurchasesPlugin();
  if (!plugin) return { status: "error", message: "PLUGIN_UNAVAILABLE" };

  try {
    const { products } = await withBillingTimeout(
      "getProducts",
      plugin.getProducts({
        productIdentifiers: [productId],
        type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
      }),
      BILLING_FETCH_TIMEOUT_MS,
    );
    const product = products.find((item) => item.identifier === productId);
    if (!product) return { status: "error", message: "NO_PRODUCT" };

    await withBillingTimeout(
      "purchaseStoreProduct",
      plugin.purchaseStoreProduct({ product }),
      BILLING_PURCHASE_TIMEOUT_MS,
    );
  } catch (error) {
    if (isPurchaseCancelledError(error)) return { status: "cancelled" };
    console.error("[billing] point purchase failed", error);
    return { status: "error", message: "PURCHASE_FAILED" };
  }

  return syncPurchasedPoints();
}

/**
 * Ask the server to credit anything bought but not yet counted.
 *
 * Also worth calling on launch: a purchase can complete while the app is being
 * killed, and the store keeps the receipt either way.
 */
export async function syncPurchasedPoints(): Promise<PointPurchaseResult> {
  try {
    const response = await fetch(apiUrl("/api/points/sync"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...entitlementHeaders(readCachedPremium()),
      },
      body: JSON.stringify({}),
    });
    if (!response.ok) {
      console.error("[billing] points sync failed with", response.status);
      return { status: "error", message: "SYNC_FAILED" };
    }
    const body = (await response.json()) as {
      credited?: number;
      purchasedPoints?: number;
    };
    return {
      status: "success",
      creditedPoints: body.credited ?? 0,
      purchasedPoints: body.purchasedPoints ?? 0,
    };
  } catch (error) {
    console.error("[billing] points sync threw", error);
    return { status: "error", message: "SYNC_FAILED" };
  }
}

/**
 * 진단(TestFlight 진단 상자가 켜졌을 때만 결제 화면에 보임, platform.ts turnDiagnosticsEnabled):
 * 스토어가 실제로 내준 것 — current offering의 패키지·상품, 구독 3개, 포인트 4개.
 * 아이폰에서 프리미엄만 오고 라이트·플러스·포인트가 안 오던 원인을 기기에서 보려고(2026-10-22).
 */
export async function billingDiagnostics(): Promise<string> {
  if (!isBillingNativePlatform()) return "rc: not native";
  if (!(await ensureConfigured())) return `rc: configure ${lastConfigureError ?? "failed"}`;
  const plugin = getPurchasesPlugin();
  if (!plugin) return "rc: no plugin";
  const parts: string[] = [];
  try {
    const offerings = await withBillingTimeout("getOfferings", plugin.getOfferings(), BILLING_FETCH_TIMEOUT_MS);
    const current = offerings.current;
    parts.push(
      `offering ${current?.identifier ?? "-"}: ` +
        (current?.availablePackages ?? []).map((pkg) => `${pkg.identifier}=${pkg.product.identifier}`).join(", ") +
        ` | all: ${Object.keys(offerings.all ?? {}).join(", ") || "none"}`,
    );
  } catch (error) {
    parts.push(`offerings err ${formatBillingError(error)}`);
  }
  try {
    const { products } = await withBillingTimeout(
      "getProducts",
      plugin.getProducts({ productIdentifiers: Object.values(PLAN_PRODUCT_IDS) }),
      BILLING_FETCH_TIMEOUT_MS,
    );
    parts.push(`subs: ${products.map((item) => `${item.identifier} ${item.priceString}`).join(", ") || "none"}`);
  } catch (error) {
    parts.push(`subs err ${formatBillingError(error)}`);
  }
  try {
    const { products } = await withBillingTimeout(
      "getProducts",
      plugin.getProducts({
        productIdentifiers: POINT_BUNDLES.map((bundle) => bundle.productId),
        type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
      }),
      BILLING_FETCH_TIMEOUT_MS,
    );
    parts.push(`points: ${products.map((item) => `${item.identifier} ${item.priceString}`).join(", ") || "none"}`);
  } catch (error) {
    parts.push(`points err ${formatBillingError(error)}`);
  }
  return parts.join("\n");
}
