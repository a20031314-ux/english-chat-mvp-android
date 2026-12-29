import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  aiConsentRequired,
  appPlatform,
  iosStoreWording,
  otherStoreName,
  inviteRewardsActive,
  socialFeaturesEnabled,
  STORE_WORDING_KEYS,
  subscriptionTermsUrl,
  videoImportAvailable,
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

test("플랫폼: 앱 밖(노드·웹)에서는 웹, 커뮤니티는 숨김 — 초대 보상은 이어 감, 스위치를 켜면 방·메시지가 돌아옴", () => {
  assert.equal(appPlatform(), "web");
  assert.equal(socialFeaturesEnabled(), false);
  assert.equal(inviteRewardsActive(), true);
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
});


test("ETS 상표 안내는 토익·토플이 열렸을 때만", async () => {
  const { EXAMS, etsNoticeShown } = await import("./exams.ts");
  const open = (id: string) => EXAMS.map((exam) => ({ ...exam, ready: exam.id === id }));
  assert.equal(etsNoticeShown(open("opic")), false);
  assert.equal(etsNoticeShown(open("toeic")), true);
  assert.equal(etsNoticeShown(open("toefl")), true);
});
