/**
 * 회차 모의고사 초안 — 지금 있는 회차(src/lib/exam/opic/sets.ts) 뒤에 이어질 회차를 비중대로 뽑아 질문 글과 함께 찍는다.
 * 읽고 어색한 것을 고친 뒤 sets.ts에 붙인다. 앞 회차와 같은 질문이 하나도 없게 못 뽑으면 거기서 멈추고 까닭(모자란 것)을 찍는다.
 *   node --experimental-strip-types scripts/opic-sets/draft.ts 5 [씨앗]
 */
import { ROLEPLAYS, TOPICS } from "../../src/lib/exam/opic/bank.ts";
import { mockQuestions, planMock, type MockPlan, type Weights } from "../../src/lib/exam/opic/mock.ts";
import { MOCK_SETS, SET_SURVEY, setPlan, type MockSet } from "../../src/lib/exam/opic/sets.ts";
import weights from "../../src/lib/exam/opic/weights.json" with { type: "json" };

const many = Number(process.argv[2] ?? 5);
let seed = Number(process.argv[3] ?? 1);
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const idsOf = (set: MockSet) => [...new Set([3, 5].flatMap((level) => mockQuestions(setPlan(set, level as 3 | 5)).map((one) => one.id)))].filter((id) => !id.startsWith("intro"));
const topicsOf = (set: MockSet) => [...set.combos, set.low, set.high].map((one) => one.topic);

const sets: MockSet[] = [...MOCK_SETS];
const from = sets.length;
while (sets.length < from + many) {
  const no = sets.length + 1;
  const taken = sets.flatMap(idsOf);
  const plays = sets.map((set) => set.play.id);
  if (plays.length >= ROLEPLAYS.length) { console.log(`\n${no}회에서 멈춤 — 롤플레이 상황 ${ROLEPLAYS.length}개를 다 씀`); break; }
  const base = { survey: SET_SURVEY, weights: weights as Weights, avoid: taken, random };
  const near = sets.slice(-2).flatMap(topicsOf);
  let made: MockSet | null = null;
  // 묶음의 모양은 난이도 3~4와 5~6의 비중을 번갈아. 반대쪽 14~15번은 이 회차에 없는 주제로 한 번 더 뽑는다.
  for (const avoidTopics of [[...plays, ...near], plays]) {
    for (let turn = 0; turn < 40 && !made; turn += 1) {
      const level = no % 2 ? 5 : 3;
      const one = planMock({ ...base, level, avoidTopics });
      const other = planMock({ ...base, level: no % 2 ? 3 : 5, avoidTopics: [...avoidTopics, ...one.combos.map((each) => each.topic), one.final!.topic] });
      const [low, high]: [MockPlan, MockPlan] = no % 2 ? [other, one] : [one, other];
      const set: MockSet = { play: one.play, combos: one.combos as unknown as MockSet["combos"], low: low.final!, high: high.final! };
      const ids = idsOf(set);
      const clash = ROLEPLAYS.find((play) => play.id === set.play.id)!.overlaps.some((id) => topicsOf(set).includes(id));
      if (new Set(topicsOf(set)).size === 5 && !clash && !plays.includes(set.play.id) && ids.every((id) => !taken.includes(id))) made = set;
    }
  }
  if (!made) { console.log(`\n${no}회에서 멈춤 — 안 쓴 질문만으로는 못 뽑음`); break; }
  sets.push(made);
  const line = (one: MockSet["low"]) => `combo("${one.topic}", ${one.angles.map((angle) => `"${angle}"`).join(", ")})`;
  console.log(`\n── ${no}회\n  { play: ${JSON.stringify(made.play)}, combos: [${made.combos.map(line).join(", ")}], low: ${line(made.low)}, high: ${line(made.high)} },`);
  if (process.env.TEXT !== "0") {
    mockQuestions(setPlan(made, 3)).forEach((one, at) => console.log(`${at + 1}. [${one.id}] ${one.text}`));
    mockQuestions(setPlan(made, 5)).slice(13).forEach((one, at) => console.log(`${at + 14}*. [${one.id}] ${one.text}`));
  }
}
const used = new Set(sets.flatMap(idsOf));
const kinds = Object.fromEntries("DRCPIQ".split("").map((kind) => {
  const all = TOPICS.flatMap((topic) => Object.keys(topic.full).filter((angle) => angle[0] === kind).map((angle) => `${topic.id}:${angle}`));
  return [kind, `${all.filter((id) => used.has(id)).length}/${all.length}`];
}));
console.log(`\n쓴 질문/있는 질문`, JSON.stringify(kinds), `롤플레이 ${sets.length}/${ROLEPLAYS.length}`);
