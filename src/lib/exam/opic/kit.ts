import type { ExamGroup, ExamType } from "../kit.ts";
import { DRILL_KINDS, drillKindOf, pickDrill, type DrillKind, type DrillPick } from "./drill.ts";
import type { Weights } from "./mock.ts";
import type { Level, Question } from "./question.ts";
import type { Attempt } from "./store.ts";

/** 오픽을 시험 탭(lib/exam/kit.ts)에 내주는 것 — 유형 묶음과 지금 풀 문제 고르기(순수 모듈). */

const NAMES: Record<DrillKind, ExamType["name"]> = {
  describe: { ko: "묘사", en: "Description" },
  routine: { ko: "습관", en: "Routine" },
  past: { ko: "과거 경험", en: "Past experience" },
  compare: { ko: "비교", en: "Comparison" },
  ask: { ko: "질문하기", en: "Asking questions" },
  solve: { ko: "문제 해결", en: "Solving a problem" },
  issue: { ko: "사회 이슈", en: "Social issue" },
};
const types = (...kinds: DrillKind[]): ExamType[] => kinds.map((id) => ({ id, name: NAMES[id], ready: true }));

export const OPIC_GROUPS: readonly ExamGroup[] = [
  { id: "topic", name: { ko: "주제 묶음", en: "Topic sets" }, where: { ko: "2~10번", en: "Questions 2–10" }, types: types("describe", "routine", "past", "compare") },
  { id: "play", name: { ko: "롤플레이", en: "Role play" }, where: { ko: "11~13번", en: "Questions 11–13" }, types: types("ask", "solve") },
  { id: "final", name: { ko: "마지막 문제", en: "Final questions" }, where: { ko: "14~15번", en: "Questions 14–15" }, types: types("issue") },
];

export const isDrillKind = (id: string | undefined): id is DrillKind => DRILL_KINDS.includes(id as DrillKind);

/** 한 문제씩 푸는 연습에서 고른 것. */
export const oneOf = (kind?: DrillKind): DrillPick => ({ mode: "only", kinds: kind ? [kind] : [], topics: [], count: 1 });

/** 말하기 수준은 마지막에 고른 것. 아직 없으면 보통 질문. */
export const levelOf = (attempts: readonly Attempt[]): Level => attempts[0]?.level ?? 3;

const seenOf = (attempts: readonly Attempt[]): string[] => attempts.flatMap((one) => one.answers.map((answer) => answer.question.id)).slice(0, 60);

export function pickOne(attempts: readonly Attempt[], weights: Weights, kind?: DrillKind, random?: () => number): Question {
  const last = kind ? null : drillKindOf(attempts[0]?.answers.at(-1)?.question.id ?? "");
  // 방금 푼 유형은 잇달아 내지 않는다.
  const pick: DrillPick = last ? { mode: "except", kinds: [last], topics: [], count: 1 } : oneOf(kind);
  return pickDrill(pick, levelOf(attempts), weights, seenOf(attempts), random)[0]!;
}

export const pickMany = (pick: DrillPick, level: Level, attempts: readonly Attempt[], weights: Weights): Question[] => pickDrill(pick, level, weights, seenOf(attempts));
