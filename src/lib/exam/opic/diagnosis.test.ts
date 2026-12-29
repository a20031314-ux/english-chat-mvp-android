import assert from "node:assert/strict";
import test from "node:test";
import { LEVELS, pickDiagnosis } from "./diagnosis.ts";
import { ROLEPLAYS, TOPICS } from "./bank.ts";

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

test("다섯 문항은 유형마다 하나씩, 주제가 겹치지 않는다", () => {
  for (const level of LEVELS) {
    for (let seed = 1; seed <= 200; seed += 1) {
      const questions = pickDiagnosis(level, [], seeded(seed));
      assert.deepEqual(questions.map((q) => q.kind), ["describe", "past", "compare", "solve", "surprise"]);
      const topics = questions.map((q) => q.id.split(":")[0]!);
      assert.equal(new Set(topics).size, 5);
      const play = ROLEPLAYS.find((entry) => entry.id === topics[3]);
      assert.ok(play && !play.overlaps.some((topic) => topics.includes(topic)));
      for (const question of questions) assert.ok(question.text.length > 30 && !question.text.includes("undefined"));
    }
  }
});

test("최근에 낸 문항은 피한다", () => {
  let recent: string[] = [];
  for (let turn = 0; turn < 4; turn += 1) {
    const ids = pickDiagnosis(5, recent, seeded(turn + 7)).map((q) => q.id);
    assert.ok(ids.every((id) => !recent.includes(id)), ids.join());
    recent = [...recent, ...ids];
  }
});

test("난이도 1~2는 쉬운 질문만", () => {
  const easy = new Set(TOPICS.flatMap((topic) => Object.values(topic.easy)));
  for (let seed = 1; seed <= 50; seed += 1) {
    for (const q of pickDiagnosis(1, [], seeded(seed))) {
      if (q.kind !== "solve") assert.ok([...easy].some((line) => q.text.endsWith(line!)), q.text);
    }
  }
});
