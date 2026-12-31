import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ROLEPLAYS, TOPICS } from "./bank.ts";
import { DRILL_KINDS, drillKindOf, drillPool, pickDrill, questionTopic, weakKinds, type DrillPick } from "./drill.ts";
import type { Weights } from "./mock.ts";
import type { Attempt } from "./store.ts";
import { TOPIC_NAME } from "./survey.ts";

const weights = JSON.parse(readFileSync(new URL("./weights.json", import.meta.url), "utf8")) as Weights;
const base: DrillPick = { mode: "only", kinds: [], topics: [], count: 5 };

test("고른 유형만, 어느 난이도에서나", () => {
  for (const kind of DRILL_KINDS) {
    for (const level of [1, 5] as const) {
      const questions = pickDrill({ ...base, kinds: [kind], count: 10 }, level, weights);
      assert.equal(questions.length, 10, `${kind} ${level}`);
      assert.ok(questions.every((question) => question.kind === kind && drillKindOf(question.id) === kind && !question.text.includes("undefined")));
      assert.equal(new Set(questions.map((question) => question.id)).size, 10);
    }
  }
});

test("고른 유형과 주제는 빼고 — 겹치는 롤플레이도 나오지 않는다", () => {
  const topics = ["banks", "music", "restaurants"];
  const pool = drillPool({ ...base, mode: "except", kinds: ["issue", "compare"], topics }, 5, weights);
  assert.ok(pool.every((item) => item.kind !== "issue" && item.kind !== "compare" && !topics.includes(item.about)));
  for (const item of pool) assert.ok(!ROLEPLAYS.find((play) => play.id === item.about && !TOPICS.some((topic) => topic.id === item.about))?.overlaps.some((topic) => topics.includes(topic)));
});

test("고른 것이 여럿이면 유형을 골고루, 다 빼면 빈 목록, 모자라면 있는 만큼", () => {
  const kinds = pickDrill({ ...base, kinds: ["compare", "solve"], count: 10 }, 5, weights).map((question) => question.kind);
  assert.equal(kinds.filter((kind) => kind === "solve").length, 5);
  assert.deepEqual(pickDrill({ ...base, mode: "except", kinds: [...DRILL_KINDS] }, 5, weights), []);
  assert.equal(pickDrill({ ...base, kinds: ["compare"], topics: ["home"], count: 10 }, 5, weights).length, 1);
});

test("전에 낸 문항은 남는 것이 있는 한 피한다", () => {
  const first = pickDrill({ ...base, kinds: ["issue"] }, 5, weights).map((question) => question.id);
  const second = pickDrill({ ...base, kinds: ["issue"] }, 5, weights, first).map((question) => question.id);
  assert.ok(!second.some((id) => first.includes(id)));
});

test("약한 유형은 덜 답한 것부터 둘, 모두 답했으면 없다", () => {
  const made = (rows: [string, string][]) =>
    ({ answers: rows.map(([id]) => ({ question: { id } })), report: { answers: rows.map(([, reached]) => ({ reached })) } }) as unknown as Attempt;
  assert.deepEqual(weakKinds(made([["intro:0", "none"], ["home:D1", "full"], ["home:C1", "part"], ["bank:S1", "none"], ["bank:RP", "part"], ["music:P1", "full"]])), ["solve", "compare"]);
  assert.deepEqual(weakKinds(made([["home:D1", "full"]])), []);
  const cut = made([["home:D1", "none"], ["bank:S1", "none"]]);
  cut.mock = { survey: [], relevel: 0 };
  cut.answers[0]!.reached = true;
  assert.deepEqual(weakKinds(cut), ["describe"]);
});

test("주제마다 화면 이름이 있고, 롤플레이와 자기소개에는 주제가 없다", () => {
  for (const topic of TOPICS) assert.ok(TOPIC_NAME[topic.id], topic.id);
  assert.equal(questionTopic("home:D1"), "home");
  for (const id of ["intro:0", "bank:RA", "bank:S2", "bank:RP"]) assert.equal(questionTopic(id), null);
});
