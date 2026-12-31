import assert from "node:assert/strict";
import test from "node:test";
import { adsSettings } from "../billing/ads.ts";
import { OPIC_MOCK_ANSWERS, PAID_TIERS, termsFor, type PlanTier } from "../billing/plans.ts";
import { issueAdRewardToken, readAdRewardToken } from "./adReward.ts";
import { getAdRewardsToday } from "./entitlementStore.ts";
import { SHARED_ANONYMOUS_ID } from "./identity.ts";
import { grantOpicAd, heardIsOurs, opicAccess, signHeard, takeOpicAnswer } from "./opicAccess.ts";

const who = (userId: string, tier: PlanTier = "free") => ({ userId, tier, terms: termsFor(tier) });
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-12-31T03:00:00Z");

test("무료: 광고 두 편에 답 하나, 한 편만 보고 날이 바뀌어도 남는다", async () => {
  const me = who("rc:opic-free");
  assert.equal(await takeOpicAnswer(me, NOW), null);
  assert.equal(await grantOpicAd(me.userId, "o-1", NOW), "granted");
  assert.equal(await grantOpicAd(me.userId, "o-1", NOW), "duplicate");
  assert.deepEqual((({ left, ads }) => [left, ads?.watched, ads?.need])(await opicAccess(me, NOW)), [0, 1, 2]);
  assert.equal(await takeOpicAnswer(me, NOW), null, "한 편으로는 못 받는다");
  await grantOpicAd(me.userId, "o-2", NOW + DAY);
  assert.equal((await opicAccess(me, NOW + DAY)).left, 1);
  const back = await takeOpicAnswer(me, NOW + DAY);
  assert.ok(back);
  assert.equal((await opicAccess(me, NOW + DAY)).left, 0);
  await back();
  assert.equal((await opicAccess(me, NOW + DAY)).left, 1, "못 받아쓰면 돌려준다");
  assert.equal(await getAdRewardsToday(me.userId), 0, "오픽 광고는 채팅을 늘리지 않는다");
});

test("하루 상한은 권할 때만 — 이미 본 광고는 상한을 넘어도 몫이 된다", async () => {
  const me = who("rc:opic-cap");
  const all = adsSettings().opicAdsPerAnswer * adsSettings().opicDailyMax;
  for (let i = 0; i < all; i += 1) {
    assert.equal((await opicAccess(me, NOW)).ads?.more, true);
    await grantOpicAd(me.userId, `cap-${i}`, NOW);
  }
  assert.equal((await opicAccess(me, NOW)).ads?.more, false);
  assert.equal((await opicAccess(me, NOW + DAY)).ads?.more, true);
  assert.equal(await grantOpicAd(me.userId, "cap-late", NOW), "granted");
});

test("유료: 한 달 몫을 다 쓰면 끝, 다음 달에 다시. 광고는 없다", async () => {
  const me = who("rc:opic-lite", "lite");
  const limit = termsFor("lite").monthlyOpicAnswers;
  for (let i = 0; i < limit; i += 1) assert.ok(await takeOpicAnswer(me, NOW));
  assert.equal(await takeOpicAnswer(me, NOW), null);
  assert.deepEqual(await opicAccess(me, NOW), { paid: true, left: 0, ads: null });
  assert.equal((await opicAccess(me, NOW + DAY)).left, limit);
});

test("파는 요금은 모의고사를 적어도 한 번 풀 수 있고, 비쌀수록 많다", () => {
  const limits = PAID_TIERS.map((tier) => termsFor(tier).monthlyOpicAnswers);
  assert.ok(limits.every((n) => n >= OPIC_MOCK_ANSWERS));
  assert.deepEqual(limits, [...limits].sort((a, b) => a - b));
  assert.equal(termsFor("free").monthlyOpicAnswers, 0);
});

test("누군지 모르는 요청은 받지 못한다", async () => {
  assert.equal(await takeOpicAnswer(who(SHARED_ANONYMOUS_ID, "premium"), NOW), null);
  assert.equal(await grantOpicAd(SHARED_ANONYMOUS_ID, "anon", NOW), "anonymous");
  assert.equal((await opicAccess(who(SHARED_ANONYMOUS_ID), NOW)).ads, null);
});

test("광고 표는 용도마다 다르다", () => {
  const token = issueAdRewardToken("rc:x", "opic");
  assert.equal(readAdRewardToken(token, "opic"), "rc:x");
  assert.equal(readAdRewardToken(token), null);
  assert.equal(readAdRewardToken(issueAdRewardToken("rc:x"), "opic"), null);
});

test("무료 분석은 받아쓴 그 글만, 세 번까지", async () => {
  const text = "I went to the park with my sister.";
  const ticket = signHeard("rc:t", text);
  assert.ok(ticket);
  assert.equal(await heardIsOurs("rc:t", "I wrote this myself.", ticket, "answer"), false);
  assert.equal(await heardIsOurs("rc:other", text, ticket, "answer"), false);
  assert.equal(await heardIsOurs("rc:t", text, undefined, "answer"), false);
  for (let i = 0; i < 3; i += 1) assert.equal(await heardIsOurs("rc:t", text, ticket, "answer"), true);
  assert.equal(await heardIsOurs("rc:t", text, ticket, "answer"), false);
  assert.equal(await heardIsOurs("rc:t", text, ticket, "report"), true);
});
