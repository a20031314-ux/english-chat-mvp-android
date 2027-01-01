#!/usr/bin/env node
/**
 * 오픽에서 나올 수 있는 상황(주제 × 유형, 롤플레이, 자기소개)을 모두 적고, 얼마나 자주 나오는지로 먼저 볼 순서를 정한다.
 *
 *   node --experimental-strip-types scripts/opic-study/situations.ts [--next 30]
 *
 * 모의고사를 여러 번 뽑아 센다(출제 비중 weights.json, 설문은 많이 고르는 것과 아무 주제나 고른 것 반반). 결과 src/lib/exam/opic/situations.json:
 * 상황 id → { share: 시험 한 번에 나올 확률, first: 먼저 볼 것 0 · 다음 1 · 나머지 2, ask: 그 상황에서 가장 자주 나오는 질문 }.
 * --next N이면 아직 스크립트가 없는 상황을 앞에서부터 N개 적는다.
 */
import fs from "node:fs";
import { ROLEPLAYS, TOPICS } from "../../src/lib/exam/opic/bank.ts";
import { drillKindOf } from "../../src/lib/exam/opic/drill.ts";
import { INTRO, mockQuestions, planMock, type Weights } from "../../src/lib/exam/opic/mock.ts";
import type { Level } from "../../src/lib/exam/opic/question.ts";
import { SET_SURVEY } from "../../src/lib/exam/opic/sets.ts";
import { situationOf, type Situation, type Study } from "../../src/lib/exam/opic/study.ts";
import weights from "../../src/lib/exam/opic/weights.json" with { type: "json" };

const TURNS = 6000;
let seed = 7;
const random = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const survey = TOPICS.filter((topic) => topic.kind === "survey").map((topic) => topic.id);
const some = () => [...survey].map((id) => ({ id, at: random() })).sort((a, b) => a.at - b.at).slice(0, 12).map(({ id }) => id);

const asked = new Map<string, number>();
for (let turn = 0; turn < TURNS; turn += 1) {
  const picks = turn % 2 ? SET_SURVEY : some();
  const plan = planMock({ level: (3 + (turn % 4)) as Level, survey: ["home", ...(turn % 3 ? ["workplace"] : []), ...picks], weights: weights as Weights, avoid: [], avoidTopics: [], random });
  for (const { id } of mockQuestions(plan)) asked.set(id, (asked.get(id) ?? 0) + 1);
}

/** 문항 모두 — 뽑히지 않은 것도 빠지지 않게. */
const every = [
  INTRO,
  ...TOPICS.flatMap((topic) => Object.keys(topic.full).map((angle) => `${topic.id}:${angle}`)),
  ...ROLEPLAYS.flatMap((play) => [`${play.id}:RA`, ...play.problems.map((_, at) => `${play.id}:S${at + 1}`), `${play.id}:RP`]),
];
const found = new Map<string, { share: number; ask: string; most: number }>();
for (const id of every) {
  const times = asked.get(id) ?? 0;
  const key = situationOf(id);
  const one = found.get(key) ?? { share: 0, ask: id, most: -1 };
  found.set(key, { share: one.share + times / TURNS, ...(times > one.most ? { ask: id, most: times } : { ask: one.ask, most: one.most }) });
}
const list = [...found].map(([id, one]) => ({ id, ...one })).sort((a, b) => b.share - a.share);
const all = list.reduce((sum, one) => sum + one.share, 0);
let sum = 0;
const out: Record<string, Situation> = {};
for (const { id, share, ask } of list) {
  out[id] = { share: Number(share.toFixed(4)), first: sum < all * 0.5 ? 0 : sum < all * 0.8 ? 1 : 2, ask };
  sum += share;
}
fs.writeFileSync("src/lib/exam/opic/situations.json", `{\n${Object.entries(out).map(([id, one]) => `${JSON.stringify(id)}: ${JSON.stringify(one)}`).join(",\n")}\n}\n`);

const study = JSON.parse(fs.readFileSync("src/lib/exam/opic/study.json", "utf8")) as Study;
const have = new Set(study.models.map((model) => situationOf(model.id)));
const ready = list.filter((one) => have.has(one.id)).reduce((total, one) => total + one.share, 0) / all;
const count = (first: number) => Object.values(out).filter((one) => one.first === first).length;
console.log(`상황 ${list.length} (먼저 ${count(0)} · 다음 ${count(1)} · 나머지 ${count(2)}) · 스크립트 있는 상황 ${list.filter((one) => have.has(one.id)).length}, 나온 문항의 ${Math.round(ready * 100)}%`);
const next = Number(process.argv[process.argv.indexOf("--next") + 1]);
if (process.argv.includes("--next")) for (const one of list.filter((row) => !have.has(row.id)).slice(0, next)) console.log(one.id, drillKindOf(one.ask) ?? "intro", one.ask, one.share.toFixed(3));
