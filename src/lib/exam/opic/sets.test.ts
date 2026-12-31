import assert from "node:assert/strict";
import test from "node:test";
import { ROLEPLAYS, TOPICS } from "./bank.ts";
import { mockQuestions } from "./mock.ts";
import type { Level } from "./question.ts";
import { MOCK_SETS, SET_SURVEY, setPlan } from "./sets.ts";

const questionsOf = (at: number, level: Level) => mockQuestions(setPlan(MOCK_SETS[at]!, level)).slice(1);

test("회차마다 15문항이고, 빠진 질문이 없다", () => {
  for (const at of MOCK_SETS.keys()) for (const level of [3, 4, 5, 6] as const) {
    const questions = questionsOf(at, level);
    assert.equal(questions.length, 14);
    assert.ok(questions.every((one) => one.text && !one.text.includes("undefined")), `${at + 1}회 ${level}`);
  }
});

test("회차끼리도, 한 회차 안에서도 같은 질문이 없다", () => {
  const seen = new Map<string, number>();
  for (const at of MOCK_SETS.keys()) for (const id of new Set([...questionsOf(at, 3), ...questionsOf(at, 5)].map((one) => one.id))) {
    assert.ok(!seen.has(id), `${id}: ${seen.get(id)}회와 ${at + 1}회`);
    seen.set(id, at + 1);
  }
});

test("한 회차의 주제는 모두 다르고 롤플레이와도 겹치지 않는다. 앞뒤 회차와는 묶음 주제가 다르다", () => {
  MOCK_SETS.forEach((set, at) => {
    const topics = [...set.combos, set.low, set.high].map((one) => one.topic);
    assert.equal(new Set(topics).size, 5, `${at + 1}회`);
    const play = ROLEPLAYS.find((one) => one.id === set.play.id)!;
    assert.ok(!topics.some((id) => play.overlaps.includes(id)), `${at + 1}회 롤플레이`);
    const before = MOCK_SETS[at - 1]?.combos.map((one) => one.topic) ?? [];
    assert.ok(!set.combos.some((one) => before.includes(one.topic)), `${at + 1}회와 앞 회차`);
    for (const id of topics) {
      const topic = TOPICS.find((one) => one.id === id)!;
      assert.ok(topic.kind === "surprise" || (SET_SURVEY as readonly string[]).includes(id), `${at + 1}회 ${id}`);
    }
    const surprises = set.combos.filter((one) => TOPICS.find((topic) => topic.id === one.topic)!.kind === "surprise").length;
    assert.ok(surprises === 1 || surprises === 2, `${at + 1}회 돌발`);
  });
});
