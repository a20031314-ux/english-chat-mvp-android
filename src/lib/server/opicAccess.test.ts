import assert from "node:assert/strict";
import test from "node:test";
import { PAID_TIERS, termsFor, type PlanTier } from "../billing/plans.ts";
import { SHARED_ANONYMOUS_ID } from "./identity.ts";
import { opicAccess, takeOpicAnalysis, takeOpicAnswer } from "./opicAccess.ts";

const who = (userId: string, tier: PlanTier = "free") => ({ userId, terms: termsFor(tier) });
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-12-31T03:00:00Z");

test("무료는 답변 분석을 받지 못한다", async () => {
  const me = who("rc:opic-free");
  assert.equal(await takeOpicAnswer(me, NOW), null);
  assert.deepEqual(await opicAccess(me, NOW), { paid: false, left: 0, keepsMock: false });
});

test("유료: 한 달 몫을 다 쓰면 끝, 다음 달에 다시", async () => {
  const me = who("rc:opic-lite", "lite");
  const limit = termsFor("lite").monthlyOpicAnswers;
  for (let i = 0; i < limit; i += 1) assert.ok(await takeOpicAnswer(me, NOW));
  assert.equal(await takeOpicAnswer(me, NOW), null);
  assert.deepEqual(await opicAccess(me, NOW), { paid: true, left: 0, keepsMock: false });
  assert.equal((await opicAccess(me, NOW + DAY)).left, limit);
});

test("모의고사 분석은 그 전부터 구독 중인 사람에게만", async () => {
  assert.equal((await opicAccess({ ...who("rc:opic-kept", "plus"), keepsMock: true }, NOW)).keepsMock, true);
  assert.equal((await opicAccess(who("rc:opic-new", "plus"), NOW)).keepsMock, false);
});

test("못 받아쓰면 몫을 돌려준다", async () => {
  const me = who("rc:opic-back", "plus");
  const back = await takeOpicAnswer(me, NOW);
  assert.ok(back);
  const limit = termsFor("plus").monthlyOpicAnswers;
  assert.equal((await opicAccess(me, NOW)).left, limit - 1);
  await back();
  assert.equal((await opicAccess(me, NOW)).left, limit);
});

test("받아쓰기를 건너뛰고 분석만 불러도 종류마다 한 달 몫까지", async () => {
  const me = who("rc:opic-direct", "lite");
  const limit = termsFor("lite").monthlyOpicAnswers;
  for (let i = 0; i < limit; i += 1) assert.ok(await takeOpicAnalysis("answer", me, NOW));
  assert.equal(await takeOpicAnalysis("answer", me, NOW), null);
  assert.ok(await takeOpicAnalysis("report", me, NOW));
  assert.equal((await opicAccess(me, NOW)).left, limit);
  assert.equal(await takeOpicAnalysis("answer", who("rc:opic-direct-free"), NOW), null);
});

test("파는 요금은 모의고사를 적어도 한 번 풀 수 있고, 비쌀수록 많다", () => {
  const limits = PAID_TIERS.map((tier) => termsFor(tier).monthlyOpicAnswers);
  // 모의고사 분석이 남은 사람이 한 번은 끝까지 분석받는 수.
  assert.ok(limits.every((n) => n >= 15));
  assert.deepEqual(limits, [...limits].sort((a, b) => a - b));
  assert.equal(termsFor("free").monthlyOpicAnswers, 0);
});

test("누군지 모르는 요청은 받지 못한다", async () => {
  assert.equal(await takeOpicAnswer(who(SHARED_ANONYMOUS_ID, "premium"), NOW), null);
  assert.equal((await opicAccess(who(SHARED_ANONYMOUS_ID, "premium"), NOW)).left, 0);
});
