import assert from "node:assert/strict";
import test from "node:test";
import { DRILL_KINDS, drillKindOf } from "./drill.ts";
import { OPIC_GROUPS, isDrillKind, oneOf, pickOne } from "./kit.ts";
import type { Weights } from "./mock.ts";
import type { Question } from "./question.ts";
import type { Attempt } from "./store.ts";
import weights from "./weights.json" with { type: "json" };

const table = weights as Weights;
const solved = (question: Question, level: Attempt["level"] = 4): Attempt => ({ id: question.id, at: 1, level, report: null, drill: oneOf(), answers: [{ question, recording: null, heard: null, notes: null }] });

test("유형 묶음에는 연습 유형이 하나씩 다 있다", () => {
  assert.deepEqual(OPIC_GROUPS.flatMap((group) => group.types.map((type) => type.id)).sort(), [...DRILL_KINDS].sort());
  assert.ok(isDrillKind("past") && !isDrillKind("p5") && !isDrillKind(undefined));
});

test("유형을 고르면 그 유형만, 푼 문제는 다시 내지 않는다", () => {
  for (const kind of DRILL_KINDS) {
    let done: Attempt[] = [];
    for (let turn = 0; turn < 6; turn += 1) {
      const question = pickOne(done, table, kind);
      assert.equal(drillKindOf(question.id), kind);
      assert.ok(!done.some((one) => one.id === question.id));
      done = [solved(question), ...done];
    }
  }
});

test("유형을 고르지 않으면 방금 푼 유형은 피한다", () => {
  let done: Attempt[] = [];
  for (let turn = 0; turn < 40; turn += 1) {
    const question = pickOne(done, table);
    if (done.length) assert.notEqual(drillKindOf(question.id), drillKindOf(done[0]!.id));
    done = [solved(question, 2), ...done];
  }
});
