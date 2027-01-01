import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { itemsOf, setOf } from "../exam/items.ts";
import { doneAt, leftIds, pickItems, planOver, readPlan, savePlan, turnOf, type Done, type Plan } from "./today.ts";

const kept = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { value: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) }, configurable: true });
beforeEach(() => kept.clear());
const DAY = 86_400_000;
const NOW = new Date(2027, 0, 20, 12).getTime();
const doneWith = (times: Record<string, number>, calls: number[] = []): Done => ({ studied: (kind, id) => (times[`${kind}|${id}`] ? { first: times[`${kind}|${id}`]!, last: times[`${kind}|${id}`]! } : null), calls });

test("한 장은 한 유형이고, 지문의 문제는 떨어지지 않는다", () => {
  for (const exam of ["toeic", "toefl"] as const) {
    const skip: string[] = [];
    for (let got = pickItems(exam, [], skip, NOW); got; got = pickItems(exam, [], skip, NOW)) {
      const items = got.ids.map((id) => itemsOf(exam).find((item) => item.id === id)!);
      assert.ok(items.every((item) => item.type === got!.type));
      assert.equal(new Set(got.ids).size, got.ids.length);
      const sets = new Set(items.map((item) => setOf(exam, item)).filter(Boolean));
      for (const set of sets) assert.equal(items.filter((item) => setOf(exam, item) === set).length, itemsOf(exam).filter((item) => item.type === got!.type && setOf(exam, item) === set).length, `${exam} ${got.type}`);
      skip.push(got.type);
    }
    assert.ok(skip.length > 5);
  }
});

test("어제 틀린 문제가 맨 앞, 오늘 틀린 것은 내일", () => {
  const [item] = itemsOf("toeic").filter((one) => !setOf("toeic", one)).slice(-1);
  assert.equal(pickItems("toeic", [{ id: item!.id, right: false, at: NOW - DAY }], [], NOW)!.ids[0], item!.id);
  assert.ok(!pickItems("toeic", [{ id: item!.id, right: false, at: NOW - 1000 }], [], NOW)!.ids.includes(item!.id));
});

test("계획을 만든 뒤에 학습한 것만 한 것이고, 덜 한 계획은 다음 날에도 그대로", () => {
  const plan: Plan = { at: NOW, tasks: [{ kind: "items", exam: "toeic", type: "t", ids: ["a", "b"] }, { kind: "call" }] };
  const half = doneWith({ "item|toeic:a": NOW + 5000, "item|toeic:b": NOW - DAY });
  const [items, call] = plan.tasks;
  assert.deepEqual(leftIds(plan, items as Extract<typeof items, { kind: "items" }>, half), ["b"]);
  assert.equal(doneAt(plan, items!, half), null);
  assert.equal(planOver(plan, half, NOW + 3 * DAY), false);
  const all = doneWith({ "item|toeic:a": NOW + 5000, "item|toeic:b": NOW + 9000 }, [NOW + 20_000]);
  assert.equal(doneAt(plan, call!, all), NOW + 20_000);
  assert.equal(planOver(plan, all, NOW + 30_000), false, "다 한 날에는 그대로 보인다");
  assert.equal(planOver(plan, all, NOW + DAY), true);
});

test("저장한 계획 — 앱에서 빠진 것이 있으면 버린다", () => {
  savePlan("toefl", { at: NOW, tasks: [{ kind: "clip", id: "1-1" }] });
  assert.equal(readPlan("toefl", () => true)?.at, NOW);
  assert.equal(readPlan("toefl", () => false), null);
  assert.equal(readPlan("opic", () => true), null);
});

test("시험이 둘이면 하루씩 번갈아, 덜 한 시험은 이어서", () => {
  const exams = ["opic", "toeic"] as const;
  assert.equal(turnOf(exams, () => false, NOW), "opic");
  assert.equal(turnOf(exams, () => false, NOW + 1000), "opic");
  assert.equal(turnOf(exams, () => true, NOW + DAY), "opic");
  assert.equal(turnOf(exams, () => false, NOW + 2 * DAY), "toeic");
  assert.equal(turnOf(["toefl"], () => false, NOW), "toefl");
  assert.equal(turnOf([], () => false, NOW), null);
});
