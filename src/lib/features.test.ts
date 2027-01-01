import { test } from "node:test";
import assert from "node:assert/strict";
import { bottomTabs } from "./features.ts";

test("하단 탭: 시험 언어는 여섯, 나머지는 홈·회화·기록 — 사람·Room은 커뮤니티가 열렸을 때만, 옛 영상 탭은 시험이 없는 언어에서 남은 사람만", () => {
  const off = { social: false, talk: true, video: false };
  assert.deepEqual(bottomTabs({ ...off, exam: true }), ["map", "exam", "talk", "scenes", "reading", "my"]);
  assert.deepEqual(bottomTabs({ ...off, exam: false }), ["map", "talk", "log"]);
  assert.deepEqual(bottomTabs({ ...off, video: true, exam: true }), ["map", "exam", "talk", "scenes", "reading", "my"]);
  assert.deepEqual(bottomTabs({ ...off, video: true, exam: false }), ["map", "talk", "video", "log"]);
  assert.deepEqual(bottomTabs({ ...off, social: true, exam: true }), ["map", "exam", "talk", "scenes", "people", "rooms", "reading", "my"]);
  assert.deepEqual(bottomTabs({ ...off, talk: false, exam: true }), ["map", "exam", "scenes", "reading", "my"]);
});
