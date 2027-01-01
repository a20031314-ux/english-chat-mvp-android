import assert from "node:assert/strict";
import { test } from "node:test";
import { itemsOf, setOf } from "./items.ts";
import { advance, dueAt, goalUnit, levelOf, type Progress } from "./mastery.ts";
import { GOALS, pointsOf } from "./points.ts";

const day = (n: number, hour = 10) => new Date(2027, 0, n, hour).getTime();

test("목표 범위 — 항목마다 서로 다른 문제가 셋 이상, 모르는 항목을 가리키는 문제가 없음", () => {
  const ids = pointsOf("toeic").map((one) => one.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(GOALS.toeic!.scores.map((score) => pointsOf("toeic", score).length), [63, 90, 105]);
  for (const id of ids) assert.ok(itemsOf("toeic").filter((item) => item.point === id).length >= 3, id);
  for (const item of itemsOf("toeic")) assert.ok(!item.point || ids.includes(item.point), item.id);
});

test("확실히 익힘 — 다른 날 다른 문제로 세 번, 마지막은 7일 뒤", () => {
  let one: Progress | undefined = advance(undefined, "noun", "a", true, day(1));
  assert.equal(levelOf(one), "learning");
  one = advance(one, "noun", "b", true, day(1, 20));
  assert.equal(one.steps.length, 1, "같은 날은 세지 않음");
  one = advance(one, "noun", "a", true, day(2, 0));
  assert.equal(one.steps.length, 1, "같은 문제는 세지 않음");
  one = advance(one, "noun", "b", true, day(2, 0));
  one = advance(one, "noun", "c", true, day(8));
  assert.equal(one.steps.length, 2, "7일이 안 됨");
  one = advance(one, "noun", "c", true, day(9, 0));
  assert.equal(levelOf(one), "sure");
  assert.equal(dueAt(one), new Date(2027, 1, 8).getTime());
  // 30일 뒤 맞히면 다시 30일, 틀리면 처음부터.
  const kept = advance(one, "noun", "a", true, day(40));
  assert.ok(levelOf(kept) === "sure" && dueAt(kept) > day(69));
  const lost = advance(kept, "noun", "b", false, day(75));
  assert.equal(levelOf(lost), "none");
  const again = advance(lost, "noun", "c", true, day(75, 12));
  assert.ok(!again.steps.length && dueAt(again) === day(76, 0), "틀린 날은 세지 않음");
  assert.equal(advance(again, "noun", "c", true, day(76)).steps.length, 1);
});

test("날마다 다 맞히면 범위가 끝나고, 한 번도 같은 문제로 세지 않음", () => {
  const all = new Map<string, Progress>();
  const solved: { id: string; right: boolean; at: number }[] = [];
  let asked = 0;
  for (let n = 1; n <= 9; n += 1)
    for (let now = day(n); ; now += 60_000) {
      const unit = goalUnit("toeic", now, all, solved, 990);
      if (!unit.length) break;
      assert.ok(unit.every((item) => setOf("toeic", item) === setOf("toeic", unit[0]!)));
      for (const item of unit) {
        const before = all.get(item.point!)?.steps.length ?? 0;
        all.set(item.point!, advance(all.get(item.point!), item.point!, item.id, true, now));
        solved.unshift({ id: item.id, right: true, at: now });
        assert.equal(all.get(item.point!)!.steps.length, before + 1, item.id);
        asked += 1;
      }
    }
  const total = pointsOf("toeic").length;
  assert.equal([...all.values()].filter((one) => levelOf(one) === "sure").length, total);
  assert.equal(asked, total * 3);
  assert.deepEqual(goalUnit("toeic", day(10), all, solved, 990), []);
});

test("틀린 항목 — 다른 항목 셋 뒤에 다른 문제로 다시 묻고, 맞히면 그날은 끝", () => {
  const all = new Map<string, Progress>();
  const solved: { id: string; right: boolean; at: number }[] = [];
  let now = day(1);
  const answer = (right: boolean) => {
    const [item] = goalUnit("toeic", (now += 60_000), all, solved);
    all.set(item!.point!, advance(all.get(item!.point!), item!.point!, item!.id, right, now));
    solved.unshift({ id: item!.id, right, at: now });
    return item!;
  };
  const missed = answer(false);
  for (let n = 0; n < 3; n += 1) assert.notEqual(answer(true).point, missed.point);
  const again = answer(true);
  assert.ok(again.point === missed.point && again.id !== missed.id);
  assert.notEqual(answer(true).point, missed.point);
  assert.equal(levelOf(all.get(missed.point!)), "none");
});

test("목표 점수 — 낮은 목표의 항목부터 내고, 고르지 않은 점수의 항목은 내지 않음", () => {
  const low = new Set(pointsOf("toeic", 700).map((one) => one.id));
  for (const score of [700, 990]) {
    const all = new Map<string, Progress>();
    const order: string[] = [];
    for (let now = day(1); ; now += 60_000) {
      const unit = goalUnit("toeic", now, all, [], score);
      if (!unit.length) break;
      // 지문 하나를 푸는 김에 같이 묻는 높은 목표의 항목은 빼고 본다.
      order.push(unit.find((item) => low.has(item.point!))?.point ?? unit[0]!.point!);
      for (const item of unit) all.set(item.point!, advance(all.get(item.point!), item.point!, item.id, true, now));
    }
    assert.equal(all.size, pointsOf("toeic", score).length);
    const firstHigh = order.findIndex((id) => !low.has(id));
    assert.ok(score === 700 ? firstHigh < 0 : order.slice(firstHigh).every((id) => !low.has(id)));
  }
});
