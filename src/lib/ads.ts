import { apiUrl } from "@/lib/apiBase";
import { interstitialLeft, shownOn } from "@/lib/billing/ads";
import { entitlementHeaders, readCachedTier } from "@/lib/billing/billingService";
import { adsAvailable, isIosApp, isRemoteShell } from "@/lib/platform";

/**
 * 광고(AdMob) — 무료 사용자에게만, 안드로이드 앱과 광고를 넣어 만든 iOS 앱에서만(platform.ts adsAvailable, 자리 전체 hub/app/ADS.md, 서버 billing/ads.ts).
 *
 * - 네이티브: 탭마다 맨 아래 · 목록 끝 · 퀴즈 문제 아래 · 끝 화면(아래 "네이티브 광고"). 한 화면에 하나, 맨 위 층 안의 자리만, 키보드가 올라오면 숨김.
 * - 전면: 끝 화면을 닫을 때만, 하루 한 번(서버 interstitialDailyMax). 학습 도중과 앱을 열자마자는 띄우지 않는다.
 * - 배너: 문제 풀이 화면의 아래가 넉넉히 비었을 때만(PracticeBanner). 앱을 열 때 광고는 없다. 모의고사·통화 중·채팅에는 어떤 광고도 두지 않는다.
 * - iOS는 추적 동의를 묻지 않고 개인 맞춤이 아닌 광고만 받는다(npa).
 * - 보상형: 채팅 한도 안내의 "광고 보고 채팅 더"(지금 꺼짐). 보상은 앱이 아니라 서버가 AdMob 콜백으로 확인해서 준다.
 *
 * 어떤 실패도 학습을 막지 않는다 — 광고가 없으면 그냥 지나간다. 구독자는 서버가 enabled=false로 답한다.
 */

type AdsConfig = {
  enabled: boolean;
  units: { interstitial: string; rewarded?: string; native?: string; banner?: string };
  interstitialMinGapSeconds: number;
  /** 하루(이 폰 날짜) 전면 횟수. */
  interstitialDailyMax?: number;
  native?: { enabled: boolean };
  banner?: { enabled: boolean };
  leave?: { roomMinutes: number };
  rewarded: { enabled: boolean; chats: number; dailyMax: number; left: number; token: string | null };
};

export type InterstitialMoment =
  | "callEnd"
  | "roomLeave"
  | "quizEnd"
  | "flipEnd";

/** Google 데모 광고 단위(개발·내부 테스트용). `NEXT_PUBLIC_ADS_TEST=1`로 빌드하면 실제 광고 대신 이것. */
const TEST_UNITS = {
  interstitial: "ca-app-pub-3940256099942544/1033173712",
  rewarded: "ca-app-pub-3940256099942544/5224354917",
};

// 시험 앱 껍데기(isRemoteShell)는 운영 웹을 불러 써서 이 값이 꺼진 채라, 거기서도 시험 광고로.
const testAds = (): boolean => process.env.NEXT_PUBLIC_ADS_TEST?.trim() === "1" || isRemoteShell();

const CONFIG_TTL_MS = 10 * 60 * 1000;
const LAST_SHOWN_KEY = "adsLastInterstitialAt";
const SHOWN_TODAY_KEY = "adsInterstitialDay.v1";

let config: AdsConfig | null = null;
let configAt = 0;
let started: Promise<boolean> | null = null;
let interstitialReady = false;
let interstitialLoading = false;

function unitFor(kind: keyof typeof TEST_UNITS, cfg: AdsConfig): string {
  return testAds() ? TEST_UNITS[kind] : (cfg.units[kind] ?? "");
}

function readLastShown(): number {
  try {
    return Number(window.localStorage.getItem(LAST_SHOWN_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function writeLastShown(at: number) {
  try {
    window.localStorage.setItem(LAST_SHOWN_KEY, String(at));
  } catch {
    // 기기 저장이 막혀 있으면 이번 실행 동안만 간격을 지킨다.
  }
  memoryLastShown = at;
}

let memoryLastShown = 0;

/** 서버가 정한 광고 설정. 구독자·광고 꺼짐이면 enabled=false. */
export async function loadAdsConfig(force = false): Promise<AdsConfig | null> {
  if (!adsAvailable()) return null;
  if (!force && config && Date.now() - configAt < CONFIG_TTL_MS) return config;
  try {
    const response = await fetch(apiUrl(`/api/ads/config${isIosApp() ? "?platform=ios" : ""}`), {
      headers: entitlementHeaders(readCachedTier() !== "free"),
    });
    if (!response.ok) return config;
    config = (await response.json()) as AdsConfig;
    configAt = Date.now();
  } catch {
    // 오프라인이면 마지막 설정 그대로(없으면 광고 없음).
  }
  return config;
}

/** 동의(EU 등에서만 창이 뜸) → SDK 시작. 한 번만. */
async function startAds(): Promise<boolean> {
  if (!adsAvailable()) return false;
  if (!started) {
    started = (async () => {
      try {
        const { AdMob, AdmobConsentStatus } = await import("@capacitor-community/admob");
        try {
          const info = await AdMob.requestConsentInfo();
          if (info.status === AdmobConsentStatus.REQUIRED && info.isConsentFormAvailable) {
            await AdMob.showConsentForm();
          }
        } catch {
          // 동의 정보를 못 받아도 SDK는 동의가 필요 없는 지역 기준으로 동작한다.
        }
        await AdMob.initialize({ initializeForTesting: testAds() });
        return true;
      } catch {
        return false;
      }
    })();
  }
  return started;
}

async function preloadInterstitial(cfg: AdsConfig) {
  if (interstitialReady || interstitialLoading) return;
  interstitialLoading = true;
  try {
    const { AdMob } = await import("@capacitor-community/admob");
    await AdMob.prepareInterstitial({ adId: unitFor("interstitial", cfg), isTesting: testAds(), npa: isIosApp() });
    interstitialReady = true;
  } catch {
    interstitialReady = false;
  } finally {
    interstitialLoading = false;
  }
}

/**
 * 앱이 준비된 뒤(첫 화면이 뜬 다음) 한 번 부른다. 설정을 받고, 무료면 SDK를 켜고 전면 광고를 미리 받아 둔다.
 * 여기서는 아무것도 띄우지 않는다(앱을 열자마자 광고 금지).
 */
export async function warmUpAds(): Promise<void> {
  const cfg = await loadAdsConfig();
  if (!cfg?.enabled) return;
  if (!(await startAds())) return;
  void preloadInterstitial(cfg);
}

type ShownDay = { day: string; count: number };
let memoryShown: ShownDay | null = null;

function localDay(now = new Date()): string {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

function readShownToday(): number {
  const today = localDay();
  const memory = memoryShown?.day === today ? memoryShown.count : 0;
  try {
    return Math.max(memory, shownOn(window.localStorage.getItem(SHOWN_TODAY_KEY), today));
  } catch {
    return memory;
  }
}

function noteShownToday() {
  memoryShown = { day: localDay(), count: readShownToday() + 1 };
  try {
    window.localStorage.setItem(SHOWN_TODAY_KEY, JSON.stringify(memoryShown));
  } catch {
    // 기기 저장이 막혀 있으면 이번 실행 동안만 센다.
  }
}

/**
 * 끝 화면을 닫을 때 부른다. 조건이 맞을 때만(무료·하루 횟수·간격), 미리 받아 둔 광고가 있을 때만 띄운다 —
 * 그 자리에서 광고를 받느라 화면을 붙잡지 않는다.
 */
export async function maybeShowInterstitial(moment: InterstitialMoment, stayedSeconds = 0): Promise<void> {
  try {
    if (!adsAvailable()) return;
    const cfg = await loadAdsConfig();
    if (!cfg?.enabled) return;
    if (!interstitialLeft(readShownToday(), cfg.interstitialDailyMax)) return;
    // 공개 방(커뮤니티 — 지금 숨김)은 서버가 정한 시간(분) 넘게 있다 나올 때만.
    if (moment === "roomLeave") {
      const minutes = cfg.leave?.roomMinutes;
      if (!minutes || stayedSeconds < minutes * 60) return;
    }
    const last = Math.max(readLastShown(), memoryLastShown);
    if (Date.now() - last < cfg.interstitialMinGapSeconds * 1000) return;
    if (!(await startAds())) return;
    if (!interstitialReady) {
      void preloadInterstitial(cfg);
      return;
    }
    const { AdMob } = await import("@capacitor-community/admob");
    interstitialReady = false;
    writeLastShown(Date.now());
    noteShownToday();
    await AdMob.showInterstitial();
    // 다음 끝을 위해 조금 뒤 다시 받아 둔다(닫히자마자 받으면 화면 전환과 겹침).
    window.setTimeout(() => void preloadInterstitial(cfg), 30_000);
  } catch {
    interstitialReady = false;
  }
}

export type RewardOffer = { chats: number; left: number };

/** 채팅 한도 안내에 "광고 보고 채팅 N번 더"를 보일지. 없으면 null. */
export async function rewardOffer(): Promise<RewardOffer | null> {
  const cfg = await loadAdsConfig(true);
  if (!cfg?.enabled || !cfg.rewarded.enabled || !cfg.rewarded.token || cfg.rewarded.left <= 0) return null;
  return { chats: cfg.rewarded.chats, left: cfg.rewarded.left };
}

export type RewardResult = "shown" | "unavailable" | "failed";

/**
 * 보상형 광고를 띄운다. 끝까지 보면 AdMob이 서버에 알리고, 서버가 그날 채팅을 늘린다(몇 초 걸림).
 * 화면은 이 함수가 끝난 뒤 waitForChatBonus로 늘어난 한도를 받아 온다.
 */
export async function showRewardedForChats(): Promise<RewardResult> {
  const cfg = await loadAdsConfig(true);
  if (!cfg?.enabled || !cfg.rewarded.enabled || !cfg.rewarded.token || cfg.rewarded.left <= 0) return "unavailable";
  if (!(await startAds())) return "unavailable";
  try {
    const { AdMob } = await import("@capacitor-community/admob");
    await AdMob.prepareRewardVideoAd({
      adId: unitFor("rewarded", cfg),
      isTesting: testAds(),
      ssv: { customData: cfg.rewarded.token },
    });
    await AdMob.showRewardVideoAd();
    configAt = 0; // 남은 횟수가 바뀌었으니 다음에 다시 받는다.
    return "shown";
  } catch {
    return "failed";
  }
}

/** 보상형 광고 뒤 서버가 한도를 늘릴 때까지 잠깐 기다린다. 늘었으면 새 한도, 아니면 null. */
export async function waitForChatBonus(previousLimit: number | null, attempts = 6): Promise<number | null> {
  for (let i = 0; i < attempts; i += 1) {
    await new Promise((resolve) => window.setTimeout(resolve, i === 0 ? 1500 : 2000));
    try {
      const response = await fetch(apiUrl("/api/entitlement"), {
        headers: entitlementHeaders(readCachedTier() !== "free"),
      });
      if (!response.ok) continue;
      const data = (await response.json()) as { dailyLimit?: number | null };
      if (typeof data.dailyLimit === "number" && (previousLimit === null || data.dailyLimit > previousLimit)) {
        return data.dailyLimit;
      }
    } catch {
      // 다음 시도
    }
  }
  return null;
}

// ─── 문제 풀이 화면의 배너 ───────────────────────────────────────────────────
//
// 웹 화면 위에 뜨는 배너 하나(플러그인 한도). 자리가 있는지는 PracticeBanner가 재고, 여기서는 켜고 끄기만 한다.
// 풀이를 나가면 지운다. 불러오는 동안 끄거나 나가면 늦게 온 광고가 글을 덮을 수 있어, 들어왔을 때 다시 본다.

/** 배너 높이(320×50). */
export const BANNER_HEIGHT = 50;
/** 광고가 없었으면 이만큼 뒤에 다시 부른다. */
const BANNER_RETRY_MS = 60_000;
let bannerWanted = false;
let bannerState: "none" | "loading" | "shown" | "hidden" = "none";
let bannerListening = false;
let bannerFailedAt = 0;
let bannerWork: Promise<unknown> = Promise.resolve();

const queueBanner = (work: () => Promise<void>) => {
  bannerWork = bannerWork.then(work).catch(() => undefined);
};

async function syncBanner(): Promise<void> {
  if (bannerState === "loading") return;
  if (!bannerWanted) {
    if (bannerState !== "shown") return;
    bannerState = "hidden";
    await (await import("@capacitor-community/admob")).AdMob.hideBanner();
    return;
  }
  if (bannerState === "shown" || Date.now() - bannerFailedAt < BANNER_RETRY_MS) return;
  const cfg = await loadAdsConfig();
  if (!cfg?.enabled || !cfg.banner?.enabled || !cfg.units.banner || !(await startAds())) return;
  const { AdMob, BannerAdPluginEvents, BannerAdPosition, BannerAdSize } = await import("@capacitor-community/admob");
  if (!bannerListening) {
    bannerListening = true;
    await AdMob.addListener(BannerAdPluginEvents.Loaded, () =>
      queueBanner(async () => {
        if (bannerState === "none") return AdMob.removeBanner();
        if (bannerState === "loading") bannerState = "shown";
        await syncBanner();
      }),
    );
    await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () =>
      queueBanner(async () => {
        if (bannerState !== "loading") return;
        bannerState = "none";
        bannerFailedAt = Date.now();
      }),
    );
  }
  // 기다리는 동안 문제가 바뀌었으면 그만둔다.
  if (!bannerWanted) return;
  if (bannerState === "hidden") {
    await AdMob.resumeBanner();
    bannerState = "shown";
    return;
  }
  bannerState = "loading";
  await AdMob.showBanner({ adId: cfg.units.banner, adSize: BannerAdSize.BANNER, position: BannerAdPosition.BOTTOM_CENTER, margin: 0, isTesting: testAds(), npa: isIosApp() }).catch(() => {
    bannerState = "none";
    bannerFailedAt = Date.now();
  });
}

/** 지금 아래가 비어 배너를 둘 수 있는지. */
export function wantPracticeBanner(on: boolean): void {
  if (!adsAvailable() || bannerWanted === on) return;
  bannerWanted = on;
  queueBanner(syncBanner);
}

/** 풀이를 나갈 때 — 배너를 지운다. */
export function dropPracticeBanner(): void {
  bannerWanted = false;
  if (!adsAvailable()) return;
  queueBanner(async () => {
    if (bannerState === "none") return;
    bannerState = "none";
    await (await import("@capacitor-community/admob")).AdMob.removeBanner();
  });
}

// ─── 화면을 덮는 층(FullScreenLayer·BodyLayer) ───────────────────────────────

/**
 * 열린 층의 순서(먼저 연 것부터, 층 id). 네이티브 광고는 맨 위 층(없으면 바닥 화면 0) 안의 자리만 보인다 —
 * 전체 화면 층 안의 광고는 그 층이 맨 위일 때 보이고, 그 위에 다른 층이 덮이면 멈춘다(2026-11-01).
 */
const layerStack: number[] = [];
let layerSeq = 0;
const layerListeners = new Set<() => void>();

/** 새 층 id(FullScreenLayer·BodyLayer가 그릴 때 한 번 받는다). 0은 바닥 화면. */
export function nextAdLayerId(): number {
  layerSeq += 1;
  return layerSeq;
}

/** 지금 맨 위 층 id(층이 없으면 0). */
export function topAdLayer(): number {
  return layerStack.length ? layerStack[layerStack.length - 1]! : 0;
}

export function subscribeAdLayers(listener: () => void): () => void {
  layerListeners.add(listener);
  return () => {
    layerListeners.delete(listener);
  };
}

function notifyLayers() {
  for (const listener of layerListeners) listener();
}

export function noteLayerOpened(id: number = nextAdLayerId()): () => void {
  layerStack.push(id);
  syncNativeFeeds();
  notifyLayers();
  return () => {
    const at = layerStack.lastIndexOf(id);
    if (at >= 0) layerStack.splice(at, 1);
    syncNativeFeeds();
    notifyLayers();
  };
}

// ─── 네이티브 광고(목록 사이, 앱 카드 모양) ─────────────────────────────────────
//
// 플러그인의 NativeAdFeed(미리보기 기능): 웹 화면에 자리(높이 고정 div)를 두면 그 위치를 따라 네이티브 광고 보기를 얹는다.
// 웹 화면 위에 떠 있어서 그 자리 위에 다른 층이 덮이거나 탭이 숨으면 멈춰야 한다(맨 위 층·active).
// 한 화면(feedId)에 광고 최대 3개, 동시에 화면 2개까지(플러그인 한도). 그래서 자리는 보이는 동안에만 붙이고(NativeAdSlot의 active·
// 맨 위 층), 화면을 떠나면 그 화면의 광고를 치운다 — 새 화면의 광고는 앞 화면을 다 치운 뒤에 만든다.
// 피드 이름은 화면 단위: 탭의 맨 아래(home · exam · talk · scenes · reading · my) · 목록 끝(exam-types · exam-past · read-end · dictionary)
// · quiz-inline(퀴즈·수업 문제 아래) · results(끝 화면) · log(기록 끝),
// 커뮤니티(숨김) talk-list · people-tab · room-lobby.

/** 네이티브 광고 자리 높이(작은 틀, 플러그인 최소 120px). */
export const NATIVE_SLOT_HEIGHT = 120;

/**
 * 문제 아래 네이티브(Quizbank·수업 퀴즈) 교체 간격(2026-11-01 사용자 "퀴즈광고 60초 교체"): 문제가 바뀔 때, 앞 광고를 붙인 지
 * 이만큼 지났으면 새 광고. 문제 도중(같은 문제 안)에는 바꾸지 않는다 — NativeAdSlot.tsx useNativeRefresh.
 */
export const NATIVE_REFRESH_MS = 60_000;

/** 앱의 어두운 카드와 맞춘 색(hub/app/DESIGN.md 토큰 값). */
const NATIVE_STYLE = {
  backgroundColor: "#121212",
  borderColor: "#FFFFFF1A",
  borderWidth: 1,
  cornerRadius: 16,
  headlineColor: "#F1F5F9",
  headlineFontSize: 14,
  bodyColor: "#94A3B8",
  bodyFontSize: 12,
  callToActionBackgroundColor: "#E8E8E4",
  callToActionTextColor: "#111111",
  callToActionFontSize: 13,
};

type NativeFeedHandle = {
  attach(slotKey: string, element: HTMLElement): void;
  detach(element: HTMLElement): void;
  pause(): Promise<void>;
  resume(): void;
  destroy(): Promise<void>;
};

/** layers: 붙은 자리마다 그 자리가 든 층(맨 위 층에 든 자리가 하나라도 있으면 보인다). */
type FeedEntry = { feed: Promise<NativeFeedHandle | null>; refs: number; active: boolean; paused: boolean; layers: Map<HTMLElement, number> };
const nativeFeeds = new Map<string, FeedEntry>();
/** 치우는 중인 화면들 — 다 끝난 뒤에 새 화면을 만들어 동시에 2개 한도를 넘지 않게. */
let nativeDestroying: Promise<unknown> = Promise.resolve();
const failedSlots = new Set<string>();
const loadedSlots = new Set<string>();
const failListeners = new Set<() => void>();

/** 이 사용자에게 네이티브 광고를 둘지(안드로이드·무료·서버 설정). */
export async function nativeAdsEnabled(): Promise<boolean> {
  if (!adsAvailable()) return false;
  const cfg = await loadAdsConfig();
  return Boolean(cfg?.enabled && cfg.native?.enabled && (cfg.units.native || testAds()));
}

function createFeed(feedId: string): Promise<NativeFeedHandle | null> {
  return (async () => {
    try {
      const cfg = await loadAdsConfig();
      if (!cfg?.enabled || !cfg.native?.enabled) return null;
      if (!(await startAds())) return null;
      await nativeDestroying.catch(() => undefined);
      const { NativeAdFeed, NativeAdPluginEvents, NativeAdTemplate } = await import("@capacitor-community/admob");
      const feed = await NativeAdFeed.create({
        feedId,
        template: NativeAdTemplate.Small,
        style: NATIVE_STYLE,
        npa: isIosApp(),
        ...(testAds() ? { isTesting: true } : { adId: cfg.units.native }),
      });
      // 광고가 실제로 들어온 자리만 바깥 여백을 편다(자리 높이는 늘 120px — 플러그인이 그보다 작은 자리는 안 불러옴).
      void feed.addListener(NativeAdPluginEvents.Loaded, (event) => {
        loadedSlots.add(`${feedId}:${event.slotKey}`);
        for (const listener of failListeners) listener();
      });
      // 채우지 못한 자리는 빈칸으로 남기지 않고 접는다.
      void feed.addListener(NativeAdPluginEvents.FailedToLoad, (event) => {
        failedSlots.add(`${feedId}:${event.slotKey}`);
        for (const listener of failListeners) listener();
      });
      return feed as unknown as NativeFeedHandle;
    } catch {
      return null;
    }
  })();
}

function syncNativeFeeds() {
  const top = topAdLayer();
  for (const entry of nativeFeeds.values()) {
    const show = entry.active && [...entry.layers.values()].includes(top);
    void entry.feed.then((feed) => {
      if (!feed) return;
      if (show && entry.paused) {
        entry.paused = false;
        feed.resume();
      } else if (!show && !entry.paused) {
        entry.paused = true;
        void feed.pause().catch(() => undefined);
      }
    });
  }
}

/**
 * 자리 하나를 광고에 붙인다(layer = 그 자리가 든 층, 바닥 화면 0). 돌려준 함수로 뗀다(마지막 자리가 떨어지면 그 화면의 광고를 모두 치움).
 */
export function attachNativeSlot(feedId: string, slotKey: string, element: HTMLElement, layer = 0): () => void {
  let entry = nativeFeeds.get(feedId);
  if (!entry) {
    entry = { feed: createFeed(feedId), refs: 0, active: true, paused: false, layers: new Map() };
    nativeFeeds.set(feedId, entry);
  }
  const current = entry;
  current.refs += 1;
  current.layers.set(element, layer);
  void current.feed.then((feed) => {
    feed?.attach(slotKey, element);
    syncNativeFeeds();
  });
  return () => {
    void current.feed.then((feed) => feed?.detach(element));
    current.layers.delete(element);
    current.refs -= 1;
    if (current.refs <= 0) {
      nativeFeeds.delete(feedId);
      const gone = current.feed.then((feed) => feed?.destroy().catch(() => undefined));
      nativeDestroying = Promise.all([nativeDestroying, gone]);
    }
  };
}

/** 그 자리에 광고가 들어왔는지(Loaded) — 들어온 자리만 바깥 여백(spaced)을 편다. */
export function nativeSlotLoaded(feedId: string, slotKey: string): boolean {
  return loadedSlots.has(`${feedId}:${slotKey}`);
}

export function nativeSlotFailed(feedId: string, slotKey: string): boolean {
  return failedSlots.has(`${feedId}:${slotKey}`);
}

export function watchNativeFailures(listener: () => void): () => void {
  failListeners.add(listener);
  return () => {
    failListeners.delete(listener);
  };
}
