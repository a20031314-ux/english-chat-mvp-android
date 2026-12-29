import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ROLEPLAYS, TOPICS } from "./bank.ts";
import { LEVELS, type Level } from "./diagnosis.ts";
import { isWeights, mockLength, mockQuestions, planMock, relevelled, replanMock, topicOfQuestion, WORK_TOPIC, type MockPlan, type Weights } from "./mock.ts";

const weights = JSON.parse(readFileSync(new URL("./weights.json", import.meta.url), "utf8")) as Weights;
const SURVEY = ["movies", "parks", "beach", "cafes", "shopping", "music", "reading", "walking", "swimming", "domestic", "abroad", "staycation", "home"];

function seeded(seed: number) {
  let state = (seed * 2654435761) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
const plans = (level: Level, count: number) => Array.from({ length: count }, (_, seed) => planMock({ level, survey: SURVEY, weights, random: seeded(seed + 1) }));
const topicsOf = (plan: MockPlan) => [...plan.combos.map((combo) => combo.topic), ...(plan.final ? [plan.final.topic] : [])];

test("비중표는 앱에 있는 이름만, 모양이 맞다", () => {
  assert.ok(isWeights(weights));
  assert.ok(!isWeights({ topic: {} }) && !isWeights(null));
  const ids = new Set(TOPICS.map((topic) => topic.id));
  for (const table of [weights.topic, weights.angleByTopic, weights.finalTopic.low, weights.finalTopic.high]) for (const id of Object.keys(table)) assert.ok(ids.has(id), id);
  for (const id of Object.keys(weights.play)) assert.ok(ROLEPLAYS.some((play) => play.id === id), id);
});

test("난이도마다 문항 수와 자리가 실제 시험과 같다", () => {
  for (const level of LEVELS) {
    for (const plan of plans(level, 300)) {
      const questions = mockQuestions(plan);
      assert.equal(questions.length, mockLength(level));
      const kinds = questions.map((question) => question.kind);
      assert.equal(kinds[0], "intro");
      assert.deepEqual(kinds.slice(10, 12), ["ask", "solve"]);
      if (level <= 2) for (const at of [1, 4, 7]) assert.deepEqual(kinds.slice(at, at + 3), ["describe", "routine", "past"]);
      else assert.deepEqual(kinds.slice(12), level <= 4 ? ["past", "describe", "ask"] : ["past", "compare", "issue"]);
      assert.equal(new Set(questions.map((question) => question.id)).size, questions.length);
      const topics = topicsOf(plan);
      assert.equal(new Set(topics).size, topics.length);
      const play = ROLEPLAYS.find((one) => one.id === plan.play.id)!;
      assert.ok(!play.overlaps.some((topic) => topics.includes(topic)));
      const surprises = plan.combos.filter((combo) => TOPICS.find((topic) => topic.id === combo.topic)!.kind === "surprise").length;
      assert.ok(surprises === 1 || surprises === 2);
      for (const combo of plan.combos) assert.ok(SURVEY.includes(combo.topic) || TOPICS.find((topic) => topic.id === combo.topic)!.kind === "surprise");
      assert.ok(plan.combos.flatMap((combo) => combo.angles).filter((angle) => angle === "P4").length <= 1);
      for (const question of questions) {
        const words = question.text.split(/\s+/).length;
        assert.ok(!question.text.includes("undefined") && words <= (level <= 2 ? 45 : 60), `${words} ${question.text}`);
      }
    }
  }
});

test("비중이 큰 것이 더 자주 나온다", () => {
  const list = plans(5, 3000);
  const share = (hit: (plan: MockPlan) => boolean) => list.filter(hit).length / list.length;
  assert.ok(share((plan) => plan.play.id === "purchase") > 2 * share((plan) => plan.play.id === "tour"));
  assert.ok(share((plan) => plan.combos.some((combo) => combo.topic === "music")) > 2 * share((plan) => plan.combos.some((combo) => combo.topic === "reading")));
  assert.ok(share((plan) => plan.final!.topic === "parks") > 2 * share((plan) => plan.final!.topic === "reading"));
});

test("지난 시험의 주제와 문항을 피하고, 남는 것이 없으면 다시 낸다", () => {
  let topics: string[][] = [];
  let ids: string[] = [];
  for (let turn = 0; turn < 6; turn += 1) {
    const plan = planMock({ level: 5, survey: SURVEY, weights, avoidTopics: topics.slice(-2).flat(), avoid: ids, random: seeded(turn + 40) });
    const questions = mockQuestions(plan).slice(1);
    const now = [...new Set(questions.map((question) => topicOfQuestion(question.id)))];
    if (turn < 3) {
      assert.ok(!now.some((topic) => topics.slice(-2).flat().includes(topic)), now.join());
      assert.ok(!questions.some((question) => ids.includes(question.id) && !question.id.endsWith(":RA") && !question.id.endsWith(":RP")));
    }
    topics = [...topics, now];
    ids = [...ids, ...questions.map((question) => question.id)];
  }
  const all = TOPICS.flatMap((topic) => Object.keys(topic.full).map((angle) => `${topic.id}:${angle}`));
  assert.equal(mockQuestions(planMock({ level: 3, survey: ["home", "music"], weights, avoid: all, random: seeded(3) })).length, 15);
});

test("일하지 않는다고 하면 직장은 나오지 않는다", () => {
  assert.ok(plans(5, 1500).every((plan) => !topicsOf(plan).includes(WORK_TOPIC)));
});

test("7번 뒤 난이도를 바꾸면 푼 문항과 롤플레이 상황은 그대로다", () => {
  for (const [from, change] of [[4, 1], [5, -1], [2, 1], [3, -1]] as const) {
    for (let seed = 1; seed <= 100; seed += 1) {
      const input = { level: from as Level, survey: SURVEY, weights, random: seeded(seed) };
      const plan = planMock(input);
      const level = relevelled(from, change);
      const next = replanMock(plan, { ...input, level });
      const before = mockQuestions(plan);
      const after = mockQuestions(next, from);
      assert.deepEqual(after.slice(0, 7), before.slice(0, 7));
      assert.equal(after.length, before.length);
      assert.equal(next.play.id, plan.play.id);
      if (from === 4) assert.equal(after[14]!.kind, "issue");
      if (from === 5) assert.equal(after[14]!.kind, "ask");
    }
  }
  assert.equal(relevelled(3, -1), 3);
  assert.equal(relevelled(6, 1), 6);
  assert.equal(relevelled(1, -1), 1);
});
