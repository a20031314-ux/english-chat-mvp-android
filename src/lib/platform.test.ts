import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  adsAvailable,
  aiConsentRequired,
  appPlatform,
  appStoreVersionIn,
  iosStoreWording,
  otherStoreName,
  socialFeaturesEnabled,
  socialLoginOffer,
  STORE_WORDING_KEYS,
  subscriptionTermsUrl,
  NO_CALL_WORDING,
  noAdsIsPerk,
  purchasesAvailable,
  UNSOLD_WORDING,
  videoImportAvailable,
  voiceCallAvailable,
} from "./platform.ts";

const overlays = JSON.parse(readFileSync(new URL("./locales/overlays.json", import.meta.url), "utf8"));
const generated = JSON.parse(readFileSync(new URL("./locales/generated.json", import.meta.url), "utf8"));
const copySource = readFileSync(new URL("./copy.ts", import.meta.url), "utf8");

test("iOS 문구: 모든 언어의 결제·구독 문구에서 Play가 사라지고 App Store가 들어감", () => {
  const values: string[] = [];
  for (const table of [overlays, generated]) {
    for (const locale of Object.keys(table)) {
      for (const key of STORE_WORDING_KEYS) {
        const value = table[locale]?.[key];
        if (typeof value === "string") values.push(value);
      }
    }
  }
  // ko·en·es는 copy.ts에 직접 있다.
  for (const key of STORE_WORDING_KEYS) {
    for (const match of copySource.matchAll(new RegExp(`${key}:\\s*\\n?\\s*"([^"]+)"`, "g"))) values.push(match[1]!);
  }
  assert.ok(values.length >= 30, `문구 ${values.length}개`);
  for (const value of values) {
    if (!/Play/.test(value)) continue;
    const out = iosStoreWording(value);
    assert.doesNotMatch(out, /Play/, out);
    assert.match(out, /App Store/, out);
  }
});

test("iOS 문구: 한국어·일본어·러시아어·아랍어 표기", () => {
  assert.equal(iosStoreWording("구독은 Play 스토어에서 따로 해지해야 해요."), "구독은 App Store에서 따로 해지해야 해요.");
  assert.equal(iosStoreWording("Playストアで解約"), "App Storeで解約");
  assert.equal(iosStoreWording("в Play Маркете."), "в App Store.");
  assert.equal(iosStoreWording("من متجر Play."), "من App Store.");
  assert.equal(iosStoreWording("Play ConsoleとRevenueCat"), "App Store ConnectとRevenueCat");
});

test("플랫폼: 앱 밖(노드·웹)에서는 웹, 커뮤니티는 숨김, 스위치를 켜면 방·메시지가 돌아옴", () => {
  assert.equal(appPlatform(), "web");
  assert.equal(socialFeaturesEnabled(), false);
  process.env.NEXT_PUBLIC_COMMUNITY = "1";
  try {
    assert.equal(socialFeaturesEnabled(), true);
  } finally {
    delete process.env.NEXT_PUBLIC_COMMUNITY;
  }
});

test("다른 스토어 구독: 아이폰에서 Play 구독, 안드로이드에서 App Store 구독만 막는다", () => {
  assert.equal(otherStoreName("PLAY_STORE", "ios"), "Google Play");
  assert.equal(otherStoreName("APP_STORE", "android"), "App Store");
  assert.equal(otherStoreName("APP_STORE", "ios"), null);
  assert.equal(otherStoreName("PLAY_STORE", "android"), null);
  assert.equal(otherStoreName("PROMOTIONAL", "ios"), null);
  assert.equal(otherStoreName(undefined, "ios"), null);
});

test("iOS 심사 항목: 약관 링크·AI 동의·영상 가져오기", () => {
  assert.match(subscriptionTermsUrl("ios") ?? "", /^https:\/\/www\.apple\.com\//);
  assert.equal(subscriptionTermsUrl("android"), null);
  assert.equal(aiConsentRequired("ios"), true);
  assert.equal(aiConsentRequired("android"), false);
  assert.equal(videoImportAvailable("ios"), false);
  assert.equal(videoImportAvailable("android"), true);
  assert.equal(noAdsIsPerk("ios"), false);
  assert.equal(noAdsIsPerk("web"), true);
});


test("ETS 상표 안내는 토익·토플이 열렸을 때만", async () => {
  const { EXAMS, etsNoticeShown } = await import("./exams.ts");
  const open = (id: string) => EXAMS.map((exam) => ({ ...exam, ready: exam.id === id }));
  assert.equal(etsNoticeShown(open("opic")), false);
  assert.equal(etsNoticeShown(open("toeic")), true);
  assert.equal(etsNoticeShown(open("toefl")), true);
});

test("App Store 조회 답에서 버전만 읽고, 출시 전(빈 답)·깨진 답은 null", () => {
  assert.equal(appStoreVersionIn('\n\n{"resultCount":1,"results":[{"version":"2.81","trackName":"languagebank"}]}'), "2.81");
  assert.equal(appStoreVersionIn('{"resultCount":0,"results":[]}'), null);
  assert.equal(appStoreVersionIn('{"results":[{"version":"beta"}]}'), null);
  assert.equal(appStoreVersionIn("<html>"), null);
});

test("AI 동의 글: 보내는 AI 회사 넷이 모든 언어에 이름으로 있음(애플 5.1.2)", () => {
  const texts = Object.values(overlays as Record<string, Record<string, string>>).flatMap((table) => [table.aiConsentBody, table.aiConsentBodyNoCalls]);
  for (const match of copySource.matchAll(/aiConsentBody(?:NoCalls)?:\s*\n?\s*"([^"]+)"/g)) texts.push(match[1]!);
  assert.ok(texts.length >= 28, `${texts.length}개`);
  for (const text of texts) for (const name of ["OpenAI", "Anthropic", "ElevenLabs", "Mistral"]) assert.ok(text?.includes(name), `${name}: ${text}`);
});

test("아이폰 권한 글: 14개 언어 모두 마이크·카메라·사진", () => {
  const strings = JSON.parse(readFileSync(new URL("../../scripts/ios-permission-strings.json", import.meta.url), "utf8"));
  const languages = Object.keys(strings).filter((key) => !key.startsWith("_"));
  assert.equal(languages.length, 14);
  for (const lang of languages)
    for (const key of ["NSMicrophoneUsageDescription", "NSCameraUsageDescription", "NSPhotoLibraryUsageDescription"]) assert.ok(strings[lang][key], `${lang} ${key}`);
});

test("카카오·Apple 로그인: 돌아오는 문이 없는 옛 APK엔 없고, iOS는 Apple 없이 카카오만 띄우지 않는다", () => {
  const on = { kakao: true, apple: true };
  assert.deepEqual(socialLoginOffer(on, "web"), on);
  assert.deepEqual(socialLoginOffer(on, "android", false), { kakao: false, apple: false });
  assert.deepEqual(socialLoginOffer(on, "android", true), on);
  assert.deepEqual(socialLoginOffer({ kakao: true, apple: false }, "ios"), { kakao: false, apple: false });
  assert.deepEqual(socialLoginOffer({ kakao: true, apple: false }, "web"), { kakao: true, apple: false });
  assert.deepEqual(socialLoginOffer({}, "web"), { kakao: false, apple: false });
});

test("화면 문구의 시험 이름은 출제사 철자(OPIc·TOEIC·TOEFL)", () => {
  const lines = readFileSync(new URL("./copy.ts", import.meta.url), "utf8").split("\n");
  assert.deepEqual(lines.filter((line) => /오픽|토익|토플/.test(line)), []);
});

test("광고: 안드로이드는 늘, iOS는 광고를 넣어 만든 빌드만, 웹은 없음", () => {
  const before = process.env.NEXT_PUBLIC_IOS_ADS;
  delete process.env.NEXT_PUBLIC_IOS_ADS;
  assert.deepEqual([adsAvailable("android"), adsAvailable("ios"), adsAvailable("web"), noAdsIsPerk("ios")], [true, false, false, false]);
  process.env.NEXT_PUBLIC_IOS_ADS = "1";
  // 요금제를 팔지 않으면 광고가 있어도 "광고 없음"을 이점으로 적지 않는다.
  assert.deepEqual([adsAvailable("ios"), adsAvailable("web"), noAdsIsPerk("ios")], [true, false, false]);
  if (before === undefined) delete process.env.NEXT_PUBLIC_IOS_ADS;
  else process.env.NEXT_PUBLIC_IOS_ADS = before;
});

test("iOS sells nothing at first, and says nothing about plans there", () => {
  assert.equal(purchasesAvailable("ios"), false);
  assert.equal(purchasesAvailable("android"), true);
  assert.equal(purchasesAvailable("web"), true);
  const plans = /Play|App Store|구독|subscri|suscrip|サブスク|订阅|đăng ký|abonn|abbon|assinatura|подписк|langganan|اشتراك|สมัครสมาชิก|सदस्यता/i;
  for (const plain of Object.values(UNSOLD_WORDING)) {
    // ko · en · es and the English fallback, then the eleven overlays.
    const written = [...copySource.matchAll(new RegExp(`^ +${plain}: "(.+)",$`, "gm"))].map((m) => m[1]!);
    assert.equal(written.length, 4, plain);
    for (const text of [...written, ...Object.values(overlays as Record<string, Record<string, string>>).map((ui) => ui[plain])]) {
      assert.ok(text, plain);
      assert.doesNotMatch(text, plans);
    }
  }
});

test("iOS 첫 출시에는 AI 통화가 없고, 남은 문구도 통화와 튜터를 말하지 않는다", () => {
  assert.equal(voiceCallAvailable("ios"), false);
  assert.equal(voiceCallAvailable("android"), true);
  assert.equal(voiceCallAvailable("web"), true);
  const calls = /통화|튜터|\bcalls?\b|tutor|llamada|通話|チューター|通话|导师|cuộc gọi|gia sư|appel|chiamat|chamada|звонк|репетитор|panggilan|مكالم|مدرّس|معلم|การโทร|ติวเตอร์|कॉल|ट्यूटर|구독|subscri/i;
  for (const plain of Object.values(NO_CALL_WORDING)) {
    const written = [...copySource.matchAll(new RegExp(`^ +${plain}: "(.+)",$`, "gm"))].map((m) => m[1]!);
    assert.equal(written.length, 4, plain);
    for (const text of [...written, ...Object.values(overlays as Record<string, Record<string, string>>).map((ui) => ui[plain])]) {
      assert.ok(text, plain);
      assert.doesNotMatch(text, calls);
    }
  }
  const strings = JSON.parse(readFileSync(new URL("../../scripts/ios-permission-strings.json", import.meta.url), "utf8"));
  for (const lang of Object.keys(strings)) if (!lang.startsWith("_")) assert.doesNotMatch(strings[lang].NSMicrophoneUsageDescription, calls, lang);
});
