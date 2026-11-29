import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyCircle } from "./circle.ts";
import { homeFlipWords } from "./homeFlip.ts";

test("홈 카드: 경계 근처에서 알아요·자주 쓴 말은 빠진다 (ja)", () => {
  const circle = emptyCircle();
  circle.lv = { b: 8, n: 30 };
  const ranked = Array.from({ length: 40 }, (_, i) => `w|語${i}`);
  const words = homeFlipWords({
    ranked,
    circle,
    stage: 1,
    cuts: [10, 20, 30],
    known: (key) => key === "w|語8",
    skip: new Set(["w|語9"]),
  });
  assert.ok(words.length > 0);
  assert.ok(!words.includes("語8"));
  assert.ok(!words.includes("語9"));
  assert.ok(words.includes("語7"));
});

test("홈 카드: 목록이 없으면 카드 없음", () => {
  assert.deepEqual(homeFlipWords({ ranked: [], circle: emptyCircle(), stage: 1, cuts: [10], known: () => false }), []);
});
