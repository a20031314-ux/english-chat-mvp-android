import { ROLEPLAYS, TOPICS, type Angle, type ProblemType, type RolePlay, type Topic } from "./bank.ts";
import type { Kind, Level, Question } from "./question.ts";

/**
 * 40분 모의고사 출제 — 실제 시험의 자리 그대로(순수 모듈).
 * 난이도 1~2는 12문항, 3~6은 15문항: 1 자기소개 · 2~4 · 5~7 · 8~10 주제 묶음 셋(설문 주제와 돌발) · 11~13 롤플레이(묻기 · 문제 풀기 · 비슷한 경험)
 * · 14~15 한 주제를 깊게(3~4는 묘사 → 면접관에게 묻기, 5~6은 비교 → 사회 이슈).
 * 무엇이 나오나는 최근 공개된 모의고사 구성을 세어 낸 비중(weights.json, 최근 달일수록 크게 셈)을 따른다. 비중에 없는 것은 있는 것 중 가장 낮은 값으로 친다.
 */

type Table = Record<string, number>;
type Bands = { low: Table; high: Table };
export type Weights = {
  month: string;
  topic: Table;
  angle: Table;
  angleByTopic: Record<string, Table>;
  play: Table;
  problem: Table;
  pattern: Bands;
  finalTopic: Bands;
  finalAngle: Bands;
};

/** 서버나 파일에서 읽은 비중이 쓸 만한 모양인지. */
export function isWeights(value: unknown): value is Weights {
  const row = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const table = (one: unknown) => typeof one === "object" && one !== null && Object.values(one).every((entry) => typeof entry === "number" && Number.isFinite(entry) && entry >= 0);
  const nested = (one: unknown) => typeof one === "object" && one !== null && Object.values(one).every(table);
  const bands = (one: unknown) => nested(one) && "low" in (one as object) && "high" in (one as object);
  return [row.topic, row.angle, row.play, row.problem].every(table) && nested(row.angleByTopic) && [row.pattern, row.finalTopic, row.finalAngle].every(bands);
}

export const EXAM_MS = 40 * 60 * 1000;
/** 이 문항 뒤에 남은 문항의 난이도를 다시 고른다. */
export const RELEVEL_AFTER = 7;
export type Relevel = -1 | 0 | 1;

export function mockLength(level: Level): 12 | 15 {
  return level <= 2 ? 12 : 15;
}

/** 다시 고른 난이도. 15문항으로 시작한 시험은 3 아래로 내려가지 않는다(문항 수와 자리는 처음 고른 난이도가 정한다). */
export function relevelled(level: Level, change: Relevel): Level {
  return Math.min(6, Math.max(level <= 2 ? 1 : 3, level + change)) as Level;
}

type Combo = { topic: string; angles: Angle[] };
export type MockPlan = {
  level: Level;
  /** 롤플레이와 그 문제(문제 목록에서의 자리), 물을 것. */
  play: { id: string; problem: number; asks: string[] };
  combos: Combo[];
  /** 14~15번 — 12문항 시험에는 없다. */
  final: Combo | null;
};

export type MockInput = {
  level: Level;
  /** 설문에서 고른 주제 id. */
  survey: readonly string[];
  weights: Weights;
  /** 지난 두 번의 모의고사에 나온 주제 · 전에 낸 문항 id. 남는 것이 있는 한 피한다. */
  avoidTopics?: readonly string[];
  avoid?: readonly string[];
  random?: () => number;
};

const PAST_ORDER: readonly Angle[] = ["P5", "P1", "P2", "P3", "P4"];
const PATTERNS = ["DRP", "DRC", "DPP", "DCP", "RPC", "RPP"] as const;
const FINAL = { low: [["D1", "D2", "D3", "D4"], ["Q1"]], high: [["C1", "C2"], ["I1", "I2", "I3"]] } as const satisfies Record<string, readonly [readonly Angle[], readonly Angle[]]>;
/** 하는 일이 있어야 나오는 주제 — 설문에서 일한다고 했을 때만. */
export const WORK_TOPIC = "workplace";

const topicOf = (id: string): Topic => TOPICS.find((topic) => topic.id === id)!;
const playOf = (id: string): RolePlay => ROLEPLAYS.find((play) => play.id === id)!;
const bandOf = (level: Level) => (level <= 4 ? "low" : "high");

export function chooser(random: () => number) {
  return <T extends string | number>(list: readonly T[], weightOf: (one: T) => number | undefined): T => {
    const known = list.map(weightOf);
    const least = Math.min(...known.filter((value): value is number => value !== undefined && value > 0));
    const weights = known.map((value) => (value ? value : Number.isFinite(least) ? least : 1));
    let left = random() * weights.reduce((sum, value) => sum + value, 0);
    for (let i = 0; i < list.length; i += 1) {
      left -= weights[i]!;
      if (left < 0) return list[i]!;
    }
    return list[list.length - 1]!;
  };
}

type Rules = { topics: boolean; pairs: boolean };

function attempt(input: MockInput, rules: Rules, random: () => number, kept?: MockPlan): MockPlan | null {
  const { level, survey, weights } = input;
  const choose = chooser(random);
  const easy = level <= 2;
  const band = bandOf(level);
  const seen = new Set(rules.pairs ? input.avoid : []);
  const avoided = new Set(rules.topics ? input.avoidTopics : []);
  const angleWeight = (topic: string, angle: Angle) => weights.angleByTopic[topic]?.[angle] ?? weights.angle[angle];
  const askable = (topic: Topic) => !(easy && topic.notBasic) && (topic.id !== WORK_TOPIC || survey.includes(WORK_TOPIC));

  /** 아직 안 낸 문장이 남은 각도 · 그것으로 채울 수 있는 묶음 순서. */
  const left = (topic: Topic, kind: string) => (Object.keys(easy ? topic.easy : topic.full) as Angle[]).filter((angle) => angle[0] === kind && !seen.has(`${topic.id}:${angle}`));
  const patternsOf = (topic: Topic) => (easy ? (["DRP"] as const) : PATTERNS).filter((pattern) => [...pattern].every((kind) => left(topic, kind).length >= pattern.split(kind).length - 1));

  let play = kept?.play;
  if (!play) {
    const id = choose(ROLEPLAYS.map((one) => one.id).filter((one) => !avoided.has(one)), (one) => weights.play[one]);
    const { problems, asks } = playOf(id);
    const fresh = problems.map((_, at) => at).filter((at) => !seen.has(`${id}:S${at + 1}`));
    if (!fresh.length) return null;
    const problem = choose(fresh, (at) => weights.problem[problems[at]!.type satisfies ProblemType]);
    // 물을 것 셋은 목록 순서대로.
    const drop = Math.floor(random() * asks.length);
    play = { id, problem, asks: asks.filter((_, at) => at !== drop).slice(0, 3) };
  }
  const blocked = new Set([...playOf(play.id).overlaps, ...avoided]);

  const combos: Combo[] = kept ? kept.combos.slice(0, 2) : [];
  const used = new Set(combos.map((combo) => combo.topic));
  // 돌발은 셋 가운데 하나나 둘, 자리는 정해져 있지 않다. 다시 고를 때는 남은 자리를 그 전의 종류 그대로.
  const surprises = random() < 0.5 ? 1 : 2;
  const odd = Math.floor(random() * 3);
  const kinds = [0, 1, 2].map((at): Topic["kind"] => (kept ? topicOf(kept.combos[at]!.topic).kind : (at === odd) === (surprises === 1) ? "surprise" : "survey"));
  for (let at = combos.length; at < 3; at += 1) {
    const list = TOPICS.filter((topic) => topic.kind === kinds[at] && askable(topic) && !blocked.has(topic.id) && !used.has(topic.id) && (topic.kind === "surprise" || survey.includes(topic.id)) && patternsOf(topic).length);
    if (!list.length) return null;
    const topic = topicOf(choose(list.map((one) => one.id), (id) => weights.topic[id]));
    const pattern = choose(patternsOf(topic), (one) => weights.pattern[band][one]);
    const angles: Angle[] = [];
    for (const kind of pattern) angles.push(choose(left(topic, kind).filter((angle) => !angles.includes(angle)), (angle) => angleWeight(topic.id, angle)));
    // 경험을 둘 물을 때는 처음 → 지난번 → 기억에 남는 일 차례로.
    const past = angles.filter((angle) => angle[0] === "P").sort((a, b) => PAST_ORDER.indexOf(a) - PAST_ORDER.indexOf(b));
    angles.forEach((angle, spot) => { if (angle[0] === "P") angles[spot] = past.shift()!; });
    used.add(topic.id);
    combos.push({ topic: topic.id, angles });
  }
  // 세 묶음이 모두 다른 모양이어야 하고, 문제를 해결한 경험은 한 번까지(13번과 겹친다).
  if (new Set(combos.map((combo) => combo.angles.join())).size < 3) return null;
  if (combos.flatMap((combo) => combo.angles).filter((angle) => angle === "P4").length > 1) return null;

  let final: Combo | null = null;
  if (mockLength(level) === 15 && (!kept || kept.final)) {
    const [first, second] = FINAL[band];
    const has = (topic: Topic, angles: readonly Angle[]) => angles.filter((angle) => topic.full[angle] && !seen.has(`${topic.id}:${angle}`));
    const list = TOPICS.filter((topic) => askable(topic) && (topic.kind === "surprise" || survey.includes(topic.id)) && !blocked.has(topic.id) && !used.has(topic.id) && has(topic, first).length && has(topic, second).length);
    if (!list.length) return null;
    const topic = topicOf(choose(list.map((one) => one.id), (id) => weights.finalTopic[band][id]));
    final = { topic: topic.id, angles: [first, second].map((angles) => choose(has(topic, angles), (angle) => weights.finalAngle[band][angle])) };
  }
  return { level, play, combos, final };
}

function draw(input: MockInput, kept?: MockPlan): MockPlan {
  const random = input.random ?? Math.random;
  // 조건을 다 지킨 것부터, 없으면 전에 낸 것을 하나씩 허락한다.
  for (const rules of [{ topics: true, pairs: true }, { topics: false, pairs: true }, { topics: false, pairs: false }]) {
    for (let turn = 0; turn < 300; turn += 1) {
      const plan = attempt(input, rules, random, kept);
      if (plan) return plan;
    }
  }
  throw new Error("opic mock: no plan");
}

export function planMock(input: MockInput): MockPlan {
  return draw(input);
}

/** 7번 뒤 난이도를 바꾼 시험 — 이미 푼 두 묶음과 롤플레이는 그대로, 8번부터의 묶음과 14~15번을 새 난이도로. 비슷한 질문이면 그대로. */
export function replanMock(plan: MockPlan, input: MockInput): MockPlan {
  return input.level === plan.level ? plan : draw(input, plan);
}

const KIND: Record<string, Kind> = { D: "describe", R: "routine", C: "compare", P: "past", I: "issue", Q: "ask" };

export function listed(items: readonly string[]): string {
  return items.length < 3 ? items.join(" and ") : `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/** 설계를 묻는 말로. 묶음 첫 문항만 주제를 연다. */
export function mockQuestions(plan: MockPlan, first: Level = plan.level): Question[] {
  const ask = (combo: Combo, easy: boolean): Question[] => {
    const topic = topicOf(combo.topic);
    return combo.angles.map((angle, at) => {
      const text = (easy ? topic.easy : topic.full)[angle]!;
      return { id: `${topic.id}:${angle}`, kind: KIND[angle[0]!]!, text: at === 0 ? `Let's talk about ${topic.say}. ${text}` : text };
    });
  };
  const easy = plan.level <= 2;
  const play = playOf(plan.play.id);
  const problem = play.problems[plan.play.problem]!;
  const act: Question[] = easy
    ? [
        { id: `${play.id}:RA`, kind: "ask", text: `Here is a situation. ${play.easyScene} Call ${play.who}. Ask two or three questions about ${listed(plan.play.asks.slice(0, 2))}.` },
        { id: `${play.id}:S${plan.play.problem + 1}`, kind: "solve", text: `I'm sorry, but there is a problem. ${problem.easy} Call ${play.who}. Say what the problem is, and ask for help.` },
      ]
    : [
        { id: `${play.id}:RA`, kind: "ask", text: `Here is a situation for you to act out. ${play.scene} Call ${play.who} and ask three or four questions about ${listed(plan.play.asks)}.` },
        { id: `${play.id}:S${plan.play.problem + 1}`, kind: "solve", text: `I'm sorry, but there is a problem you need to deal with. ${problem.full} Call ${play.who}, explain the situation, and suggest two or three ways to solve it.` },
      ];
  if (mockLength(first) === 15) act.push({ id: `${play.id}:RP`, kind: "past", text: `That's the end of the situation. ${play.experience}` });
  return [
    { id: INTRO, kind: "intro", text: "Let's begin the interview. Please tell me a little about yourself." },
    ...plan.combos.flatMap((combo, at) => ask(combo, at < 2 ? first <= 2 : easy)),
    ...act,
    ...(plan.final ? ask(plan.final, false) : []),
  ];
}

/** 채점하지 않는 첫 문항. */
export const INTRO = "intro:0";
export const SAMPLE_QUESTION = "This is a practice question. What is the weather like today? Tell me about it.";
export const topicOfQuestion = (id: string) => id.split(":")[0]!;
