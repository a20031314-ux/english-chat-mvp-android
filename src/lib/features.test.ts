import { test } from "node:test";
import assert from "node:assert/strict";
import { bottomTabs } from "./features.ts";

test("하단 탭: 시험 언어는 시험·회화·영상 회화, 나머지는 홈·회화·기록 — 사람·Room은 커뮤니티가 열렸을 때만, 영상은 남은 사람만", () => {
  const off = { social: false, talk: true, video: false };
  assert.deepEqual(bottomTabs({ ...off, exam: true }), ["exam", "talk", "scenes", "reading", "my"]);
  assert.deepEqual(bottomTabs({ ...off, exam: false }), ["map", "talk", "log"]);
  assert.deepEqual(bottomTabs({ ...off, video: true, exam: true }), ["exam", "talk", "scenes", "video", "reading", "my"]);
  assert.deepEqual(bottomTabs({ ...off, video: true, exam: false }), ["map", "talk", "video", "log"]);
  assert.deepEqual(bottomTabs({ ...off, social: true, exam: true }), ["exam", "talk", "scenes", "people", "rooms", "reading", "my"]);
  assert.deepEqual(bottomTabs({ ...off, talk: false, exam: true }), ["exam", "scenes", "reading", "my"]);
});
