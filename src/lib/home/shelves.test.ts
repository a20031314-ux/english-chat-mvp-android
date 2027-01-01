import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { freshFirst, shelfOrder, stepOrder, usedDays } from "./shelves.ts";

const kept = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { value: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) }, configurable: true });
beforeEach(() => kept.clear());
const DAY = 86_400_000;
const NOW = new Date(2027, 0, 20, 12).getTime();
const none = { exam: 0, video: 0, reading: 0, talk: 0 };

test("지난 14일에 쓴 날만 센다 — 하루에 여러 번은 하루", () => {
  const clip = (at: number) => ({ kind: "clip" as const, language: "en", id: String(at), first: at, last: at });
  assert.deepEqual(usedDays([clip(NOW), clip(NOW - 1000), clip(NOW - 2 * DAY), clip(NOW - 20 * DAY)], [NOW - DAY], NOW), { ...none, video: 2, talk: 1 });
});

test("이틀 이상 더 쓴 칸이 하루에 한 자리만 올라간다", () => {
  assert.deepEqual(stepOrder(["exam", "video", "reading", "talk"], { ...none, talk: 1 }), ["exam", "video", "reading", "talk"]);
  const first = shelfOrder("opic", none, NOW);
  assert.deepEqual(first, ["exam", "video", "reading", "talk"]);
  const used = { ...none, talk: 6 };
  assert.deepEqual(shelfOrder("opic", used, NOW), first, "그날은 그대로");
  assert.deepEqual(shelfOrder("opic", used, NOW + DAY), ["exam", "video", "talk", "reading"]);
  assert.deepEqual(shelfOrder("opic", used, NOW + 2 * DAY), ["exam", "talk", "video", "reading"]);
  assert.deepEqual(shelfOrder("none", used, NOW + 2 * DAY), ["video", "talk", "reading"], "시험이 바뀌면 처음부터");
});

test("안 한 것이 앞, 차례는 그대로", () => assert.deepEqual(freshFirst([1, 2, 3, 4], (n) => n < 3), [3, 4, 1, 2]));
