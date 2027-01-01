import { Capacitor } from "@capacitor/core";
import { communityOpen } from "./community.ts";

/**
 * 어느 앱(플랫폼)에서 돌고 있는지와, 플랫폼마다 다르게 켜고 끄는 기능.
 *
 * iOS 1차 출시(2026-10, `hub/work/drafts/ios-launch.md`)는 사용자끼리 주고받는 기능
 * (말하는 방·1:1 메시지)을 뺀다. 애플 심사가 사용자 생성 콘텐츠에 약관 동의·
 * 거르기·신고 처리 운영을 요구하고, 숨은 입구는 "숨긴 기능"으로 걸리기 때문이다.
 * 준비가 끝나면 Vercel에 `NEXT_PUBLIC_IOS_SOCIAL=1`을 넣고 다시 빌드하면 켜진다
 * (앱 번들에 들어가는 값이라 iOS 앱 빌드가 새로 필요하다).
 */
export type AppPlatform = "android" | "ios" | "web";

export function appPlatform(): AppPlatform {
  if (typeof window === "undefined") return "web";
  const platform = Capacitor.getPlatform();
  if (platform === "ios") return "ios";
  if (platform === "android") return "android";
  return "web";
}

/**
 * 시험 앱 껍데기(2026-11-02 사용자 "내가 말할 때마다 이 앱에만 업데이트"): 디버그 APK가 앱 안 파일 대신
 * 운영 웹(languagebank.net)을 불러 쓰는 경우(`CAPACITOR_DEV_SERVER_URL`로 만든 빌드). 이때는 main에 올라간
 * 화면이 바로 보이므로 새 배포를 알려 주고(ShellUpdate), 광고는 언제나 시험 광고(lib/ads.ts — 실제 광고를 누르면 계정 위험).
 * Play 앱은 앱 안 파일(https://localhost)이라 해당 없음.
 */
export function isRemoteShell(): boolean {
  if (typeof window === "undefined" || appPlatform() === "web") return false;
  const host = window.location.hostname;
  return host !== "localhost" && host !== "127.0.0.1" && host !== "";
}

export function isIosApp(): boolean {
  return appPlatform() === "ios";
}

/** 사람 사이 기능(말하는 방·프로필·팔로우·1:1·단체방·게시판). 전체 스위치는 `community.ts`, 열려 있어도 iOS는 따로 켠다. */
export function socialFeaturesEnabled(): boolean {
  if (!communityOpen()) return false;
  if (!isIosApp()) return true;
  return process.env.NEXT_PUBLIC_IOS_SOCIAL?.trim() === "1";
}

/**
 * 영상 플레이어를 잠깐 음소거해도 되는지(문장 다시 듣기의 앞부분을 소리 없이 넘길 때).
 * iOS 웹뷰는 사용자가 누르지 않은 때(타이머)에 보낸 unMute를 무시해서, 문장을 한 번 눌러 들은 뒤부터
 * 영상이 끝까지 소리 없이 재생됐다(2026-10-25 사용자: "특정 부분부터 화면은 나오는데 소리가 안 나"). iOS는 음소거하지 않는다.
 */
export function videoMuteAllowed(): boolean {
  return !isIosApp();
}

/**
 * Google 로그인. iOS에서 Google을 띄우면 애플이 "Apple로 로그인"도 같이 요구한다
 * (심사 지침 4.8). iOS에는 Google용 클라이언트를 따로 만들지 않아 두지 않는다.
 */
export function googleLoginAvailable(): boolean {
  // 웹(2026-10-20): Google Cloud 웹 클라이언트에 www.languagebank.net·english-chat-mvp.vercel.app 원본과
  // 리디렉션(끝 "/")을 넣어 둠. 팝업으로 로그인하고 id 토큰은 서버가 같은 클라이언트 id로 확인한다.
  return appPlatform() !== "ios";
}

/**
 * 카카오·Apple 로그인(브라우저를 열고 돌아오는 방식). 안드로이드는 돌아오는 문(LoginReturn 플러그인)이 든
 * 빌드부터 — 시험 앱 껍데기는 새 화면을 옛 APK에서 열 수 있어 플러그인이 있는지로 본다.
 * iOS는 카카오만 띄우면 심사 지침 4.8에 걸려 Apple이 켜져 있을 때만 카카오도 보인다.
 */
export function socialLoginOffer(
  config: { kakao?: boolean; apple?: boolean },
  platform: AppPlatform = appPlatform(),
  returns: boolean = platform !== "android" || Capacitor.isPluginAvailable("LoginReturn"),
): { kakao: boolean; apple: boolean } {
  const apple = returns && config.apple === true;
  return { apple, kakao: returns && config.kakao === true && (platform !== "ios" || apple) };
}

/**
 * 기기가 YouTube 미디어(오디오)를 직접 내려받아 받아쓰는 길. 애플 심사는 제3자
 * 미디어를 내려받는 기능을 막는다(지침 5.2.3). iOS에서는 자막이 있는 영상과
 * 서버가 준비해 둔 영상만 쓴다.
 */
export function deviceMediaDownloadAllowed(): boolean {
  return !isIosApp();
}

/**
 * 통화 한 턴의 녹음·받아쓰기 상태를 화면 구석에 보여 주는 진단 상자(맥 없이 아이폰 문제를 보려고, 2026-10-20).
 * TestFlight 빌드 작업 흐름이 `NEXT_PUBLIC_IOS_DIAG=1`로 켠다. **App Store 심사에 낼 빌드에서는 끈다.**
 */
export function turnDiagnosticsEnabled(): boolean {
  return isIosApp() && process.env.NEXT_PUBLIC_IOS_DIAG?.trim() === "1";
}

/**
 * 이 iOS 빌드에 광고가 들었는지(사용자 2027-01-01 "ios환경에도 광고 추가해줘"). `NEXT_PUBLIC_IOS_ADS=1`로 만든 빌드만 —
 * 같은 값이 플러그인(capacitor.config.ts)과 Info.plist의 AdMob 앱 ID(scripts/ios-project.mjs)도 넣는다. App Store 신고와 맞춰 켠다.
 */
export function iosAdsBuilt(): boolean {
  return process.env.NEXT_PUBLIC_IOS_ADS?.trim() === "1";
}

/** 광고(AdMob, `lib/ads.ts`) — 안드로이드 앱과 광고를 넣어 만든 iOS 앱. 웹에는 AdMob이 없다. */
export function adsAvailable(platform: AppPlatform = appPlatform()): boolean {
  return platform === "android" || (platform === "ios" && iosAdsBuilt());
}

/**
 * 앱에서 요금제·포인트를 파는지. iOS 첫 출시는 무료만(사용자 2027-01-01 "IOS는 일단 무료로 출시") —
 * 상단바 요금제 버튼·결제 화면·🔒·구독을 말하는 글이 모두 이 값을 본다. 팔지 않는 앱에서는 다른 곳(Play)에서 산
 * 요금제와 포인트도 적용하지 않는다: 애플은 같은 것을 앱 안에서도 팔 때만 허용한다(심사 지침 3.1.3(b)).
 * 상품을 갖춰 팔기 시작할 때 NEXT_PUBLIC_IOS_BILLING=1로 빌드한다.
 */
export function purchasesAvailable(platform: AppPlatform = appPlatform()): boolean {
  return platform !== "ios" || process.env.NEXT_PUBLIC_IOS_BILLING?.trim() === "1";
}

/** 팔지 않는 앱에서 구독을 말하는 문구 → 구독 없이 쓴 문구(lib/resolveUiCopy.ts). */
export const UNSOLD_WORDING = {
  roleplayOutOfPoints: "roleplayTrialDone",
  accountDeleteConfirm: "accountDeleteConfirmFree",
  accountLogoutConfirm: "accountLogoutConfirmFree",
} as const;

/**
 * AI 통화가 있는지. iOS 첫 출시에는 숨긴다(사용자 2027-01-01 "아이폰은 무료통화는 일단 숨겨줘") — 회화 탭·통화 기록·
 * 통화를 말하는 글이 모두 이 값을 본다. 코드와 이 폰의 통화 기록은 그대로다. 다시 켤 때 NEXT_PUBLIC_IOS_CALLS=1로 빌드하고
 * 마이크 권한 글(scripts/ios-permission-strings.json)에 통화를 더한다.
 */
export function voiceCallAvailable(platform: AppPlatform = appPlatform()): boolean {
  return platform !== "ios" || process.env.NEXT_PUBLIC_IOS_CALLS?.trim() === "1";
}

/**
 * 통화가 없는 앱에서 통화와 튜터를 말하는 문구 → 빼고 쓴 문구(lib/resolveUiCopy.ts). 동의 글은 목소리를 보내지 않는다고 적는다:
 * 통화도 답안 분석(구독)도 없는 동안만 맞다. 둘 중 하나라도 켜면 이 글을 바꾸고 동의를 다시 받는다.
 */
export const NO_CALL_WORDING = {
  aiConsentTitle: "aiConsentTitleNoCalls",
  aiConsentBody: "aiConsentBodyNoCalls",
  accountLoginHint: "accountLoginHintNoCalls",
  accountLogoutConfirm: "accountLogoutConfirmNoCalls",
} as const;

/** 결제 화면의 "광고 없음" 줄 — 요금제를 팔고, 무료에 광고가 있는 곳에서만(웹은 AdSense가 있음). */
export function noAdsIsPerk(platform: AppPlatform = appPlatform()): boolean {
  return purchasesAvailable(platform) && (platform !== "ios" || iosAdsBuilt());
}

/**
 * 다른 스토어에서 이미 구독 중인지(사용자 결정 2026-10-20: 안드로이드 구독자는 아이폰에서 결제를 막는다,
 * 거꾸로도 같게). RevenueCat 권한의 `store`("PLAY_STORE"·"APP_STORE"…)를 보고, 이 기기와 다른 스토어면
 * 그 스토어 이름을 돌려준다. 같은 계정으로 로그인해야 RevenueCat이 다른 스토어 구독을 알려 준다.
 * 프로모션·서버가 준 기간(초대 보상 등)은 스토어가 아니라 막지 않는다.
 */
export function otherStoreName(store: string | null | undefined, platform: AppPlatform = appPlatform()): string | null {
  if (!store) return null;
  const apple = store === "APP_STORE" || store === "MAC_APP_STORE";
  if (platform === "ios" && store === "PLAY_STORE") return "Google Play";
  if (platform === "android" && apple) return "App Store";
  return null;
}

/** 개인정보처리방침(웹 도메인). */
export const PRIVACY_POLICY_URL = "https://www.languagebank.net/privacy";

/** 구독 약관 링크. iOS는 애플 표준 이용약관(EULA), 그 밖은 없음(Play는 요구하지 않음). */
export function subscriptionTermsUrl(platform: AppPlatform = appPlatform()): string | null {
  return platform === "ios" ? "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" : null;
}

/** 구독을 해지·관리하는 스토어 이름(자동 갱신 안내 문구에 들어감). */
export function subscriptionStoreName(platform: AppPlatform = appPlatform()): string {
  return platform === "ios" ? "App Store" : "Google Play";
}

/**
 * AI 데이터 동의(애플 심사 5.1.2(i), 2025-11): 채팅·통화·사진을 OpenAI로 보내기 전에 앱 안에서 밝히고 동의를 받는다.
 * iOS만(안드로이드·웹은 처리방침과 통화 안내로 이미 안내). 동의는 이 기기에 저장(`AiConsentGate.tsx`).
 */
export function aiConsentRequired(platform: AppPlatform = appPlatform()): boolean {
  return platform === "ios";
}

/** 사용자가 붙여 넣은 YouTube 링크로 영상 학습을 가져오는 입구. iOS 1차는 이달의 영상만(심사 5.2.2·5.2.3). */
export function videoImportAvailable(platform: AppPlatform = appPlatform()): boolean {
  return platform !== "ios";
}

/** App Store Connect 앱 ID(2026-10-23 첫 제출). */
const APP_STORE_ID = "6824542951";

/**
 * App Store에 지금 올라가 있는 버전을 애플의 공개 조회에 묻는 주소. 한국 스토어를 먼저, 없으면 기본(미국).
 * 출시 전에는 결과가 비어 있다.
 */
export const APP_STORE_LOOKUP_URLS = [
  `https://itunes.apple.com/lookup?id=${APP_STORE_ID}&country=kr`,
  `https://itunes.apple.com/lookup?id=${APP_STORE_ID}`,
] as const;

/** 조회 답에서 버전 이름만("2.81"). 앱이 없거나 모양이 다르면 null. */
export function appStoreVersionIn(body: string): string | null {
  try {
    const version = (JSON.parse(body) as { results?: { version?: unknown }[] }).results?.[0]?.version;
    return typeof version === "string" && /^\d+(\.\d+){0,2}$/.test(version) ? version : null;
  } catch {
    return null;
  }
}

/** 앱 바깥(스토어)으로 보내는 업데이트 링크. */
const PLAY_LISTING = "https://play.google.com/store/apps/details?id=com.yourname.englishchat";

export function storeListingUrl(): string {
  if (isIosApp()) {
    // 바꿀 일이 있으면 NEXT_PUBLIC_APP_STORE_URL.
    const fromEnv = process.env.NEXT_PUBLIC_APP_STORE_URL?.trim();
    return fromEnv || `https://apps.apple.com/app/id${APP_STORE_ID}`;
  }
  return PLAY_LISTING;
}

/**
 * 결제·구독 문구는 Play 스토어를 가리키며 14개 언어로 쓰여 있다. iOS에서는 그
 * 이름만 App Store로 바꿔 보여 준다(언어마다 쓰는 표기를 그대로 찾아 바꿈).
 */
const STORE_NAME_PATTERNS: [RegExp, string][] = [
  [/Play Console/g, "App Store Connect"],
  [/Google Play(?: Store)?/g, "App Store"],
  [/Play ?(?:Store|스토어|ストア|商店|Маркете|Маркет)/g, "App Store"],
  [/متجر Play/g, "App Store"],
];

export function iosStoreWording(text: string): string {
  let out = text;
  for (const [pattern, replacement] of STORE_NAME_PATTERNS) out = out.replace(pattern, replacement);
  return out;
}

/** 스토어 이름이 들어 있는 문구 키. 새로 생기면 여기에 더한다. */
export const STORE_WORDING_KEYS = [
  "accountDeleteConfirm",
  "paywallPurchaseTimeout",
  "paywallNoProduct",
] as const;
