import assert from "node:assert/strict";
import { test } from "node:test";
import { drillPool } from "./drill.ts";
import { gradeFor, modelFor } from "./models.ts";
import { mockQuestions } from "./mock.ts";
import { LEVELS } from "./question.ts";
import { MOCK_SETS, setPlan } from "./sets.ts";
import { situationOf, type Model } from "./study.ts";
import study from "./study.json" with { type: "json" };
import weights from "./weights.json" with { type: "json" };

const models = study.models as unknown as Model[];

test("모의고사와 연습에 나오는 모든 질문에 같은 상황의 스크립트가 있다", () => {
  for (const level of LEVELS) {
    const asked = [
      ...MOCK_SETS.flatMap((set) => mockQuestions(setPlan(set, level))),
      ...drillPool({ mode: "except", kinds: [], topics: [], count: 1 }, level, weights).map((item) => item.question),
    ];
    for (const question of asked) {
      const model = modelFor(models, question.id);
      assert.ok(model, question.id);
      assert.equal(situationOf(model.id), situationOf(question.id));
    }
  }
});

test("그 질문에 쓴 스크립트가 먼저, 없는 질문은 null", () => {
  for (const model of models) assert.equal(modelFor(models, model.id), model);
  assert.equal(modelFor(models, "nowhere:D1"), null);
});

test("난이도 1~4는 IM2, 5는 IH, 6은 AL", () => {
  assert.deepEqual(LEVELS.map(gradeFor), [0, 0, 0, 0, 1, 2]);
});
