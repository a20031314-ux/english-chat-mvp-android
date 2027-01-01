import { goalScore, setGoalScore } from "../exam/points.ts";
import { EXAMS, type ExamId } from "../exams.ts";

/**
 * 학습 목표 — 첫 체크에서 고른 시험과, 시험마다 지금 수준과 목표(사용자 2027-01-01 "준비하고 있는 시험이 있나요? 라고 물어보고 없으면 시험체크는 스킵").
 * 홈의 오늘 학습과 칸 차례, 시험 탭의 차례가 이것을 본다. 이 폰에만 둔다. TOEIC 목표 점수는 목표 범위(exam/points.ts goalScore)와 하나다.
 */
export type ExamGoal = { id: ExamId; /** 지금 수준 — 빈 글이면 첫 시험. */ now?: string; goal?: string };
export type LearnGoals = { exams: ExamGoal[] };

/** 시험마다 고를 수 있는 지금과 목표. 낮은 것부터. TOEFL은 2026년 1월부터의 1~6점. */
export const STEPS: Record<ExamId, { now: readonly string[]; goal: readonly string[] }> = {
  opic: { now: ["", "IL", "IM1", "IM2", "IM3", "IH"], goal: ["IM2", "IM3", "IH", "AL"] },
  toeic: { now: ["", "500", "600", "700", "800", "900"], goal: ["700", "900", "990"] },
  toefl: { now: ["", "2", "3", "4", "5"], goal: ["4", "5", "6"] },
};
const OPIC_ORDER = ["", "IL", "IM1", "IM2", "IM3", "IH", "AL"];
const rank = (exam: ExamId, value: string): number => (exam === "opic" ? OPIC_ORDER.indexOf(value) : Number(value));

/** 지금보다 높은 목표만 고를 수 있다. */
export const canAim = (exam: ExamId, now: string, goal: string): boolean => rank(exam, goal) > rank(exam, now);
/** 처음 골라 두는 목표 — 지금 바로 위. */
export const nextGoal = (exam: ExamId, now: string): string => STEPS[exam].goal.find((goal) => canAim(exam, now, goal))!;

const KEY = "learnGoals.v1";

export function cleanGoals(raw: unknown): LearnGoals | null {
  const rows = (raw as { exams?: unknown } | null)?.exams;
  if (!Array.isArray(rows)) return null;
  const exams = EXAMS.flatMap(({ id }): ExamGoal[] => {
    const row = rows.find((one) => (one as { id?: unknown } | null)?.id === id) as { now?: unknown; goal?: unknown } | undefined;
    if (!row) return [];
    const now = STEPS[id].now.find((one) => one === row.now);
    const goal = STEPS[id].goal.find((one) => one === row.goal);
    return [now === undefined || !goal ? { id } : { id, now, goal }];
  });
  return { exams };
}

const listeners = new Set<() => void>();
let held: { raw: string | null; goals: LearnGoals | null } = { raw: null, goals: null };

/** 아직 첫 체크를 안 했으면 null. */
export function readGoals(): LearnGoals | null {
  let raw: string | null = null;
  try {
    raw = globalThis.localStorage?.getItem(KEY) ?? null;
  } catch {
    // 저장이 막힌 기기에서는 이번에만.
    return held.goals;
  }
  if (raw !== held.raw) {
    try {
      held = { raw, goals: cleanGoals(JSON.parse(raw ?? "null")) };
    } catch {
      held = { raw, goals: null };
    }
  }
  return held.goals;
}

export function saveGoals(goals: LearnGoals): void {
  const kept = cleanGoals(goals)!;
  const raw = JSON.stringify(kept);
  held = { raw, goals: kept };
  const toeic = kept.exams.find((one) => one.id === "toeic");
  if (toeic?.goal) setGoalScore("toeic", Number(toeic.goal));
  try {
    globalThis.localStorage?.setItem(KEY, raw);
  } catch {
    // 앱을 닫을 때까지만.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeGoals(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** 그 시험의 지금과 목표. TOEIC은 목표 범위 화면에서 바꾼 점수가 앞선다. */
export function goalOf(goals: LearnGoals | null, exam: ExamId): ExamGoal | null {
  const one = goals?.exams.find((row) => row.id === exam);
  if (!one) return null;
  if (exam !== "toeic" || !one.goal) return one;
  const score = String(goalScore("toeic"));
  return canAim(exam, one.now ?? "", score) ? { ...one, goal: score } : one;
}

/** 읽을 글의 수준(1 쉬움 · 2 중간 · 3 어려움) — 고른 시험 가운데 가장 낮은 지금 수준에 맞춘다. */
export function readLevel(goals: LearnGoals | null): 1 | 2 | 3 {
  const places = (goals?.exams ?? []).map((one) => (one.now ? STEPS[one.id].now.indexOf(one.now) / (STEPS[one.id].now.length - 1) : 0));
  const low = places.length ? Math.min(...places) : 0;
  return low < 0.5 ? 1 : low < 0.9 ? 2 : 3;
}

/** 스크립트의 등급 자리(0 IM2 · 1 IH · 2 AL) — 목표 등급의 것, IM3는 한 단계 위인 IH. */
export const scriptGrade = (goal: string | undefined): number => (goal === "AL" ? 2 : goal === "IH" || goal === "IM3" ? 1 : 0);
