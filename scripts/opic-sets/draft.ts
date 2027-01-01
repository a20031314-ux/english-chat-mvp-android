/**
 * 회차 모의고사 초안 — 지금 있는 회차(src/lib/exam/opic/sets.ts) 뒤에 이어질 회차를 질문 글과 함께 찍는다. 읽고 고친 뒤 sets.ts에 붙인다.
 * 비중대로 여러 번 뽑아, 앞 회차들이 아직 안 낸 상황(situations.json — 주제 × 유형)을 가장 많이, 자주 나오는 것부터 덮는 것을 고른다.
 * 겹침 기준은 sets.ts QUESTION_GAP · PLAY_GAP · PROBLEM_GAP. 회차마다 덮은 비율을 찍는다(출제 비중으로 센 것 · 상황 수).
 *   node --experimental-strip-types scripts/opic-sets/draft.ts 5 [씨앗]      TEXT=0이면 질문 글 없이
 */
import { ROLEPLAYS } from "../../src/lib/exam/opic/bank.ts";
import { mockQuestions, planMock, type MockPlan, type Weights } from "../../src/lib/exam/opic/mock.ts";
import { comboKey, MOCK_SETS, near, problemKey, SET_SURVEY, setPlan, setQuestionIds, type MockSet } from "../../src/lib/exam/opic/sets.ts";
import situations from "../../src/lib/exam/opic/situations.json" with { type: "json" };
import { situationOf, type Situation } from "../../src/lib/exam/opic/study.ts";
import weights from "../../src/lib/exam/opic/weights.json" with { type: "json" };

const many = Number(process.argv[2] ?? 5);
let seed = Number(process.argv[3] ?? 1);
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const topicsOf = (set: MockSet) => [...set.combos, set.low, set.high].map((one) => one.topic);

const table = situations as Record<string, Situation>;
const share = (ids: Iterable<string>) => [...ids].reduce((sum, id) => sum + (table[id]?.share ?? 0), 0);
const all = share(Object.keys(table));
const coveredBy = (sets: readonly MockSet[]) => new Set([situationOf("intro:0"), ...sets.flatMap(setQuestionIds).map(situationOf)]);
const covered = (sets: readonly MockSet[]) => {
  const have = coveredBy(sets);
  return `${Math.round((share(have) / all) * 100)}% (상황 ${have.size}/${Object.keys(table).length})`;
};

const TURNS = 400;
const sets: MockSet[] = [...MOCK_SETS];
const from = sets.length;
sets.forEach((_, at) => console.log(`${at + 1}회까지 ${covered(sets.slice(0, at + 1))}`));
while (sets.length < from + many) {
  const no = sets.length + 1;
  const recent = near(sets);
  const combos = new Set(sets.flatMap((set) => set.combos.map(comboKey)));
  const have = coveredBy(sets);
  const last = sets.at(-1)?.combos.map((one) => one.topic) ?? [];
  const base = { survey: SET_SURVEY, weights: weights as Weights, avoid: [...recent.questions, ...recent.problems], random };
  let best: { set: MockSet; gain: number } | null = null;
  // 묶음의 모양은 난이도 3~4와 5~6의 비중을 번갈아. 반대쪽 14~15번은 이 회차에 없는 주제로 한 번 더 뽑는다.
  for (const back of [2, 1]) {
    const avoidTopics = [...recent.plays, ...sets.slice(-back).flatMap(topicsOf)];
    for (let turn = 0; turn < TURNS; turn += 1) {
      const level = no % 2 ? 5 : 3;
      const one = planMock({ ...base, level, avoidTopics });
      const other = planMock({ ...base, level: no % 2 ? 3 : 5, avoidTopics: [...avoidTopics, ...one.combos.map((each) => each.topic), one.final!.topic] });
      const [low, high]: [MockPlan, MockPlan] = no % 2 ? [other, one] : [one, other];
      const set: MockSet = { play: one.play, combos: one.combos as unknown as MockSet["combos"], low: low.final!, high: high.final! };
      const topics = topicsOf(set);
      if (new Set(topics).size < 5 || ROLEPLAYS.find((play) => play.id === set.play.id)!.overlaps.some((id) => topics.includes(id))) continue;
      if (recent.plays.includes(set.play.id) || recent.problems.includes(problemKey(set)) || setQuestionIds(set).some((id) => recent.questions.includes(id))) continue;
      if (set.combos.some((each) => combos.has(comboKey(each)) || last.includes(each.topic))) continue;
      const gain = share(new Set(setQuestionIds(set).map(situationOf).filter((id) => !have.has(id))));
      if (!best || gain > best.gain) best = { set, gain };
    }
    if (best) break;
  }
  if (!best) { console.log(`\n${no}회에서 멈춤 — 겹침 기준을 지키면서는 못 뽑음`); break; }
  const made = best.set;
  sets.push(made);
  const line = (one: MockSet["low"]) => `combo("${one.topic}", ${one.angles.map((angle) => `"${angle}"`).join(", ")})`;
  console.log(`\n── ${no}회 · 여기까지 ${covered(sets)}\n  { play: ${JSON.stringify(made.play)}, combos: [${made.combos.map(line).join(", ")}], low: ${line(made.low)}, high: ${line(made.high)} },`);
  if (process.env.TEXT !== "0") {
    mockQuestions(setPlan(made, 3)).forEach((one, at) => console.log(`${at + 1}. [${one.id}] ${one.text}`));
    mockQuestions(setPlan(made, 5)).slice(13).forEach((one, at) => console.log(`${at + 14}*. [${one.id}] ${one.text}`));
  }
}
