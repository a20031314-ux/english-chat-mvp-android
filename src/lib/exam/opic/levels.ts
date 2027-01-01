import { TOPICS, type Angle } from "./bank.ts";
import type { DrillKind } from "./drill.ts";
import type { Weights } from "./mock.ts";
import type { Level } from "./question.ts";

/**
 * 문제마다 붙는 난이도 — 두 가지를 따로 적는다(순수 모듈).
 * 1. examLevels: 시험이 정한 것. 그 난이도의 시험에 나오는 문제인가. 벗어난 난이도에는 내지 않는다.
 * 2. HARD · SOFT: 우리가 판단한 것. 3~6에서는 시험 질문이 거의 같으므로, 질문을 하나씩 읽고 답하기 쉬운 것과 어려운 것을 갈랐다. 나오는 비중만 바꾸고 빼지는 않는다.
 *    쉬움 = 눈앞의 장소·물건이나 내 하루를 있는 그대로 말하면 답이 됨. 어려움 = 나라나 사회 전체를 설명하거나, 까닭을 따지거나, 여럿이 얽힌 문제를 차례대로 풀어 말해야 함. 나머지는 보통.
 */

const byId = new Map(TOPICS.map((topic) => [topic.id, topic]));

/** 시험이 정한 범위 [가장 낮은, 가장 높은]. 14~15번 가운데 면접관에게 묻기는 3~4, 사회 이슈는 5~6에만 있고, 1~2에는 비교가 없다. */
export function examLevels(id: string): readonly [Level, Level] {
  const [about = "", mark = ""] = id.split(":");
  const topic = byId.get(about);
  if (!topic) return mark === "RP" ? [3, 6] : [1, 6];
  if (mark === "Q1") return [3, 4];
  if (mark[0] === "I") return [5, 6];
  return mark[0] !== "C" && topic.easy[mark as Angle] && !topic.notBasic ? [1, 6] : [3, 6];
}

export function inExam(id: string, level: Level): boolean {
  const [from, to] = examLevels(id);
  return level >= from && level <= to;
}

const SOFT: Partial<Record<Angle, string>> = {
  D1: "home shows parks shopping cafes walking domestic beach fitness workplace hiking swimming cycling banks hotels restaurants library hair neighborhood school pets museum bars camping sportplay hospital",
  D2: "parks cafes staycation beach fitness gatherings library freetime family",
  D3: "movies music cooking tv furniture phones chores food camping",
  D4: "home shopping cafes music cooking domestic staycation beach hiking swimming tv games cycling weather internet restaurants clothes furniture phones freetime family food school bars sportplay",
  R1: "home movies parks cafes walking staycation beach fitness workplace hiking swimming tv games cycling instrument transport library phones freetime family school pets museum bars camping",
  R2: "movies parks shopping cafes music reading cooking walking domestic beach fitness hiking swimming tv games cycling instrument sportsgames transport health restaurants clothes chores library neighborhood freetime calls family food pets museum bars camping sportplay driving sns",
  P1: "movies parks cafes beach tv games cycling phones food",
  P2: "movies parks shopping cafes walking beach fitness hiking swimming tv games cycling restaurants holidays library hair festivals freetime family food pets museum bars camping sportplay",
  P5: "parks beach swimming food",
};
const HARD: Partial<Record<Angle, string>> = {
  D1: "nature neighborcountry",
  D2: "citycountry",
  D3: "nature jobs environment volunteer",
  D4: "jobs",
  R1: "internet environment",
  R3: "recycling internet banks hotels health clothes jobs chores citycountry environment",
  C1: "workplace recycling weather internet transport banks plans gatherings clothes jobs chores neighborhood calls citycountry environment food school biztrip driving learning sns neighborcountry",
  C2: "abroad nature jobs neighborhood calls citycountry neighborcountry",
  P1: "environment",
  P3: "reading recycling internet jobs phones environment sns",
  P4: "domestic abroad workplace recycling banks hotels plans gatherings neighborhood calls driving",
};

/** 우리가 판단한 어려움 — -1 쉬움 · 0 보통 · 1 어려움. 표에 없으면 보통. */
export function judged(id: string): -1 | 0 | 1 {
  const [about = "", mark = ""] = id.split(":");
  const has = (table: Partial<Record<Angle, string>>) => Boolean(table[mark as Angle]?.split(" ").includes(about));
  return has(SOFT) ? -1 : has(HARD) ? 1 : 0;
}

const LEAN: Record<Level, number> = { 1: 1, 2: 1, 3: 0.5, 4: 0.75, 5: 1.35, 6: 2 };
/** 고른 난이도에서 이 문제가 나오는 비중 — 낮은 난이도는 쉬운 것, 높은 난이도는 어려운 것이 더. */
export const leanOf = (id: string, level: Level): number => LEAN[level] ** judged(id);

const KIND: Record<string, DrillKind> = { D: "describe", R: "routine", C: "compare", P: "past" };
/** 시험 한 번에 그 유형이 몇 문항 나오나(13번 빼고) — 주제 묶음은 비중표의 모양대로, 14~15번은 난이도대로. */
export function kindShare(level: Level, weights: Weights): Partial<Record<DrillKind, number>> {
  const out: Partial<Record<DrillKind, number>> = { ask: 1, solve: 1 };
  const add = (kind: DrillKind, n: number) => { out[kind] = (out[kind] ?? 0) + n; };
  const patterns = level <= 2 ? { DRP: 1 } : weights.pattern[level <= 4 ? "low" : "high"];
  const all = Object.values(patterns).reduce((sum, value) => sum + value, 0);
  for (const [pattern, value] of Object.entries(patterns)) for (const mark of pattern) add(KIND[mark]!, (3 * value) / all);
  if (level >= 3) for (const kind of level <= 4 ? (["describe", "ask"] as const) : (["compare", "issue"] as const)) add(kind, 1);
  return out;
}

const KEY = "opicLevel.v1";
/** 저장이 막힌 폰에서도 앱을 켠 동안은 남는다. */
let picked: Level | null = null;
/** 마지막에 고른 난이도(이 폰). 고른 적이 없으면 null. */
export function chosenLevel(): Level | null {
  if (picked) return picked;
  try {
    const level = Number(globalThis.localStorage?.getItem(KEY));
    return level >= 1 && level <= 6 ? (level as Level) : null;
  } catch {
    return null;
  }
}
export function chooseLevel(level: Level): void {
  picked = level;
  try {
    globalThis.localStorage?.setItem(KEY, String(level));
  } catch {
    // picked에만.
  }
}
/** 시험에서 부르는 이름 — 처음 고른 난이도와 7번 뒤 난이도. 연습은 같은 것으로 쓴다. */
export const levelName = (level: Level): string => `${level}-${level}`;
