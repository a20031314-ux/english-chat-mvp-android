import { ROLEPLAYS, TOPICS, type Angle, type RolePlay, type Topic } from "./bank.ts";
import type { Kind, Level, Question } from "./diagnosis.ts";
import { INTRO, chooser, listed, topicOfQuestion, type Weights } from "./mock.ts";
import type { Attempt } from "./store.ts";

/**
 * 골라 연습 — 고른 유형·주제만, 또는 그것만 빼고. 질문과 비중은 모의고사와 같은 것을 쓴다(순수 모듈).
 * 유형을 골고루 돌아가며 뽑고, 한 번 안에서 같은 주제와 전에 낸 문항은 남는 것이 있는 한 피한다.
 */

export const DRILL_KINDS = ["describe", "routine", "compare", "past", "ask", "solve", "issue"] as const satisfies readonly Kind[];
export type DrillKind = (typeof DRILL_KINDS)[number];
export const DRILL_COUNTS = [3, 5, 10] as const;
/** only = 고른 것만(고르지 않은 칸은 모두), except = 고른 것 빼고. */
export type DrillPick = { mode: "only" | "except"; kinds: DrillKind[]; topics: string[]; count: number };

const KIND: Record<string, DrillKind> = { D: "describe", R: "routine", C: "compare", P: "past", I: "issue", Q: "ask" };

/** 문항이 어느 유형인지 — 진단의 돌발·쉬운 비교 자리도 실제로 물은 것으로 본다. 자기소개는 없음. */
export function drillKindOf(id: string): DrillKind | null {
  if (id === INTRO) return null;
  const mark = id.split(":")[1] ?? "";
  if (mark === "RA") return "ask";
  if (mark === "RP") return "past";
  return mark[0] === "S" ? "solve" : (KIND[mark[0] ?? ""] ?? null);
}

type Item = { question: Question; kind: DrillKind; /** 겹쳐 내지 않을 주제 — 롤플레이는 상황 자신. */ about: string; weight: number };

function kept(value: string, list: readonly string[], mode: DrillPick["mode"]): boolean {
  if (mode === "except") return !list.includes(value);
  return !list.length || list.includes(value);
}

function playKept(play: RolePlay, pick: DrillPick): boolean {
  if (pick.mode === "except") return !play.overlaps.some((topic) => pick.topics.includes(topic));
  return !pick.topics.length || play.overlaps.some((topic) => pick.topics.includes(topic));
}

export function drillPool(pick: DrillPick, level: Level, weights: Weights): Item[] {
  const easy = level <= 2;
  const wants = (kind: DrillKind) => kept(kind, pick.kinds, pick.mode);
  const lines = (topic: Topic) => Object.keys(topic.full).flatMap((key): Item[] => {
    const angle = key as Angle;
    const kind = KIND[angle[0]!]!;
    // 쉬운 문장이 아예 없는 유형(비교·이슈·묻기)은 고른 사람에게 보통 문장으로 낸다.
    const text = easy && !["compare", "issue", "ask"].includes(kind) ? topic.easy[angle] : topic.full[angle];
    if (!wants(kind) || !text) return [];
    const weight = (weights.topic[topic.id] ?? 0.01) * (weights.angleByTopic[topic.id]?.[angle] ?? weights.angle[angle] ?? 0.05);
    return [{ kind, about: topic.id, weight, question: { id: `${topic.id}:${angle}`, kind, text: angle === "Q1" ? text : `Let's talk about ${topic.say}. ${text}` } }];
  });
  const acts = (play: RolePlay): Item[] => {
    const weight = (weights.play[play.id] ?? 0.02) * 0.1;
    const scene = easy ? play.easyScene : play.scene;
    return [
      ...(wants("ask")
        ? [{
            kind: "ask" as const, about: play.id, weight,
            question: { id: `${play.id}:RA`, kind: "ask" as const, text: easy ? `Here is a situation. ${scene} Call ${play.who}. Ask two or three questions about ${listed(play.asks.slice(0, 2))}.` : `Here is a situation for you to act out. ${scene} Call ${play.who} and ask three or four questions about ${listed(play.asks.slice(0, 3))}.` },
          }]
        : []),
      ...(wants("solve")
        ? play.problems.map((problem, at) => ({
            kind: "solve" as const, about: play.id, weight: weight * (weights.problem[problem.type] ?? 0.1),
            question: { id: `${play.id}:S${at + 1}`, kind: "solve" as const, text: easy ? `Here is a situation. ${scene} ${problem.easy} Call ${play.who}. Say what the problem is, and ask for help.` : `Here is a situation for you to act out. ${scene} ${problem.full} Call ${play.who}, explain what happened, and suggest two or three ways to solve the problem.` },
          }))
        : []),
    ];
  };
  return [...TOPICS.filter((topic) => kept(topic.id, pick.topics, pick.mode)).flatMap(lines), ...ROLEPLAYS.filter((play) => playKept(play, pick)).flatMap(acts)];
}

export function pickDrill(pick: DrillPick, level: Level, weights: Weights, avoid: readonly string[] = [], random: () => number = Math.random): Question[] {
  const choose = chooser(random);
  const seen = new Set(avoid);
  let pool = drillPool(pick, level, weights);
  const kinds = [...new Set(pool.map((item) => item.kind))].map((kind) => ({ kind, order: random() })).sort((a, b) => a.order - b.order).map((one) => one.kind);
  const out: Item[] = [];
  for (let turn = 0; out.length < pick.count && pool.length; turn += 1) {
    const mine = pool.filter((item) => item.kind === kinds[turn % kinds.length]);
    if (!mine.length) continue;
    const about = new Set(out.map((item) => item.about));
    const fresh = mine.filter((item) => !seen.has(item.question.id));
    const list = [fresh.filter((item) => !about.has(item.about)), fresh, mine.filter((item) => !about.has(item.about)), mine].find((one) => one.length)!;
    const at = choose(list.map((_, index) => index), (index) => list[index]!.weight);
    out.push(list[at]!);
    pool = pool.filter((item) => item !== list[at]);
  }
  return out.map((item) => item.question);
}

/** 결과에서 덜 답한 유형 — 평균이 낮은 것부터 둘까지. 모두 답했으면 없음. */
export function weakKinds(attempt: Pick<Attempt, "answers" | "report" | "mock">): DrillKind[] {
  const scores = new Map<DrillKind, number[]>();
  attempt.answers.forEach((answer, at) => {
    // 시간이 끝나 못 본 문항은 약하다는 근거가 아니다.
    if (attempt.mock && !answer.reached) return;
    const kind = drillKindOf(answer.question.id);
    const reached = attempt.report?.answers[at]?.reached;
    if (kind && reached) scores.set(kind, [...(scores.get(kind) ?? []), reached === "full" ? 1 : reached === "part" ? 0.5 : 0]);
  });
  return [...scores]
    .map(([kind, list]) => ({ kind, mean: list.reduce((sum, value) => sum + value, 0) / list.length }))
    .filter((one) => one.mean < 1)
    .sort((a, b) => a.mean - b.mean)
    .slice(0, 2)
    .map((one) => one.kind);
}

/** 문항의 주제 id. 롤플레이와 자기소개는 없음. */
export function questionTopic(id: string): string | null {
  const [, mark = ""] = id.split(":");
  return id === INTRO || /^(RA|RP|S\d)$/.test(mark) ? null : topicOfQuestion(id);
}
