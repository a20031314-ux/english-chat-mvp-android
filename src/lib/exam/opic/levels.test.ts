import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { drillPool, type DrillPick } from "./drill.ts";
import { fitLevel, levelsFor, oneOf } from "./kit.ts";
import { chooseLevel, chosenLevel, examLevels, inExam, judged, kindShare, leanOf } from "./levels.ts";
import { mockQuestions, type Weights } from "./mock.ts";
import { MOCK_SETS, setPlan } from "./sets.ts";

const weights = JSON.parse(readFileSync(new URL("./weights.json", import.meta.url), "utf8")) as Weights;
const every: DrillPick = { mode: "only", kinds: [], topics: [], count: 1 };

test("시험이 정한 범위 — 모의고사에 나오는 문제는 그 난이도의 범위 안에 있다", () => {
  for (const set of MOCK_SETS) for (const level of [3, 4, 5, 6] as const) {
    for (const question of mockQuestions(setPlan(set, level))) assert.ok(inExam(question.id, level), `${level} ${question.id}`);
  }
  assert.deepEqual(examLevels("recycling:I1"), [5, 6]);
  assert.deepEqual(levelsFor(oneOf("issue"), weights), [5, 6]);
  assert.deepEqual(levelsFor(oneOf("compare"), weights), [3, 4, 5, 6]);
  assert.equal(fitLevel(oneOf("issue"), 3, weights), 5);
  assert.equal(fitLevel(oneOf("past"), 2, weights), 2);
});

test("우리가 판단한 어려움은 있는 문제에만 붙고, 낮은 난이도는 쉬운 것이 · 높은 난이도는 어려운 것이 더 나온다", () => {
  const part = (level: 3 | 6, hard: number) => {
    const pool = drillPool(every, level, weights).filter((item) => /:[DRP]\d$/.test(item.question.id));
    const sum = (list: typeof pool) => list.reduce((total, item) => total + item.weight, 0);
    return sum(pool.filter((item) => judged(item.question.id) === hard)) / sum(pool);
  };
  assert.ok(part(3, -1) > part(6, -1) && part(3, 1) < part(6, 1));
  assert.ok(part(6, -1) > 0 && part(3, 1) > 0, "빼지는 않는다");
  assert.equal(leanOf("home:D1", 1), 1);
});

test("표에 적은 문제는 모두 문제은행에 있고, 쉬움과 어려움에 함께 적히지 않는다", () => {
  const source = readFileSync(new URL("./levels.ts", import.meta.url), "utf8");
  const ids = (name: string) => [...source.slice(source.indexOf(`const ${name}`)).split("};")[0]!.matchAll(/^  (\w\d): "([^"]*)"/gm)].flatMap((row) => row[2]!.split(" ").map((topic) => `${topic}:${row[1]}`));
  const bank = new Set(drillPool(every, 6, weights).map((item) => item.question.id));
  const [soft, hard] = [ids("SOFT"), ids("HARD")];
  assert.ok(soft.length > 50 && hard.length > 50);
  assert.deepEqual([...soft, ...hard].filter((id) => !bank.has(id)), []);
  assert.deepEqual(soft.filter((id) => hard.includes(id)), []);
});

test("유형은 시험에 나오는 만큼 — 1~2에는 비교가 없고 5~6에는 사회 이슈가 있다", () => {
  assert.equal(kindShare(1, weights).compare, undefined);
  assert.equal(kindShare(4, weights).issue, undefined);
  assert.equal(kindShare(6, weights).issue, 1);
});

test("고른 난이도를 기억한다", () => {
  assert.equal(chosenLevel(), null);
  chooseLevel(5);
  assert.equal(chosenLevel(), 5);
});
