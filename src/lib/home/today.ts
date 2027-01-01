import { itemsOf, isChoice, lastSolved, pickItem, type ExamItem, type ItemExam, type Solved } from "../exam/items.ts";
import { goalScore, pointsOf } from "../exam/points.ts";
import type { StudyKind } from "../exam/opic/study.ts";
import type { Question } from "../exam/opic/question.ts";
import type { ExamId } from "../exams.ts";
import type { StudiedKind, Studied } from "../studied.ts";
import type { TutorScene } from "../tutors/scenes.ts";

/**
 * 오늘의 학습 — 카드 두세 장이 하루치(사용자 2027-01-01 "기본적인 학습방식을 제시한다면").
 * 시험마다 계획 하나: OPIc 문제 · 스크립트 · 통화, TOEIC 문제 · 문제 · 비즈니스 영상, TOEFL 문제 · 문제 · 읽기, 시험이 없으면 영상 · 통화.
 * 다 하지 않은 계획은 다음 날에도 그대로이고, 다 했으면 다음 날 새로 만든다. 이 폰에만 둔다.
 * 했는지는 따로 적지 않고 학습한 때(studied.ts)와 통화 기록에서 읽는다.
 */
export type Task =
  | { kind: "items"; exam: ItemExam; type: string; ids: string[] }
  | { kind: "opic"; question: Question }
  | { kind: "script"; id: string; of: StudyKind; topic: string; grade: number; lines: string[]; count: number }
  | { kind: "clip"; id: string }
  | { kind: "read"; id: string }
  | { kind: "call"; scene?: TutorScene };
export type PlanKey = ExamId | "none";
export type Plan = { /** 만든 때. 이 뒤에 학습한 것만 한 것으로 친다. */ at: number; tasks: Task[] };

/** 한 장의 문제 수 — 지문이 있는 유형은 지문을 끝까지 풀도록 조금 넘기도 한다. */
export const TASK_ITEMS = 5;
const TASK_ITEMS_MAX = 7;

const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);
export const dayOf = (at: number): string => {
  const date = new Date(at);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

/** 문제 한 장 — 어제까지 틀린 문제가 있으면 그 유형에서 틀린 것부터, 없으면 덜 푼 유형에서 안 푼 것부터(TOEIC은 목표 범위 안의 것 먼저). */
export function pickItems(exam: ItemExam, solved: readonly Solved[], skip: readonly string[] = [], now = Date.now()): { type: string; ids: string[] } | null {
  const items = itemsOf(exam).filter((item) => !skip.includes(item.type));
  const byId = new Map(items.map((item) => [item.id, item]));
  const last = new Map(lastSolved(solved).map((one) => [one.id, one]));
  const today = midnight(now);
  const wrong = [...last.values()].filter((one) => !one.right && one.at < today && byId.has(one.id));
  const type = wrong[0] ? byId.get(wrong[0].id)!.type : pickItem(items, solved, undefined, now)?.type;
  if (!type) return null;
  const scope = new Set(pointsOf(exam, goalScore(exam)).map((one) => one.id));
  const out = (item: ExamItem) => Number(Boolean(item.point) && scope.size > 0 && !scope.has(item.point!));
  const mine = items.filter((item) => item.type === type);
  const fresh = mine.filter((item) => !last.has(item.id)).sort((a, b) => out(a) - out(b));
  const old = mine.filter((item) => last.has(item.id) && !wrong.some((one) => one.id === item.id)).sort((a, b) => last.get(a.id)!.at - last.get(b.id)!.at);
  const ids: string[] = [];
  const add = (unit: readonly ExamItem[]) => {
    const more = unit.filter((item) => !ids.includes(item.id));
    if (ids.length < TASK_ITEMS && (!ids.length || ids.length + more.length <= TASK_ITEMS_MAX)) ids.push(...more.map((item) => item.id));
  };
  for (const one of wrong) if (byId.get(one.id)!.type === type) add([byId.get(one.id)!]);
  // 같은 지문의 문제는 떨어뜨리지 않는다.
  for (const list of [fresh, old]) for (const item of list) add(isChoice(item) && item.set ? list.filter((other) => isChoice(other) && other.set === item.set) : [item]);
  return ids.length ? { type, ids } : null;
}

export type Done = {
  studied: (kind: StudiedKind, id: string) => Studied | null;
  /** 통화를 마친 때들. */
  calls: readonly number[];
};

/** 학습한 때는 초까지만 남으므로 만든 때도 초로 맞춘다. */
const since = (plan: Plan) => Math.floor(plan.at / 1000) * 1000;

/** 그 카드에서 이 계획을 만든 뒤에 아직 안 한 문제. */
export const leftIds = (plan: Plan, task: Extract<Task, { kind: "items" }>, done: Done): string[] => task.ids.filter((id) => (done.studied("item", `${task.exam}:${id}`)?.last ?? -1) < since(plan));

/** 그 카드를 마친 때. 아직이면 null. */
export function doneAt(plan: Plan, task: Task, done: Done): number | null {
  const from = since(plan);
  const at = (kind: StudiedKind, id: string) => {
    const last = done.studied(kind, id)?.last ?? -1;
    return last >= from ? last : null;
  };
  switch (task.kind) {
    case "items":
      return leftIds(plan, task, done).length ? null : Math.max(...task.ids.map((id) => done.studied("item", `${task.exam}:${id}`)!.last));
    case "opic":
      return at("item", `opic:${task.question.id}`);
    case "script":
      return at("script", task.id);
    case "clip":
      return at("clip", task.id);
    case "read":
      return at("read", task.id);
    case "call":
      return done.calls.find((one) => one >= from) ?? null;
  }
}

/** 새로 만들 때인가 — 계획이 없거나, 어제까지 다 한 계획. 덜 한 것은 며칠이 지나도 그대로다. */
export function planOver(plan: Plan | null, done: Done, now = Date.now()): boolean {
  if (!plan?.tasks.length) return true;
  const ends = plan.tasks.map((task) => doneAt(plan, task, done));
  return ends.every((end) => end !== null) && Math.max(...(ends as number[])) < midnight(now);
}

// ── 이 폰 ───────────────────────────────────────────────────────────────────────────────────────

const PLANS = "todayPlan.v1";
const TURN = "todayTurn.v1";

function read(key: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(globalThis.localStorage?.getItem(key) ?? "null") as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
function write(key: string, value: unknown): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // 저장이 막힌 기기에서는 이번에만.
  }
}

/** 저장한 계획 — 앱에서 빠진 문제나 영상이 들어 있으면(exists) 버리고 새로 만든다. */
export function readPlan(key: PlanKey, exists: (task: Task) => boolean): Plan | null {
  const plan = read(PLANS)[key] as Partial<Plan> | undefined;
  if (!plan || typeof plan.at !== "number" || !Array.isArray(plan.tasks) || !plan.tasks.length) return null;
  return plan.tasks.every((task) => Boolean(task) && typeof task === "object" && exists(task)) ? { at: plan.at, tasks: plan.tasks } : null;
}
export const savePlan = (key: PlanKey, plan: Plan): void => write(PLANS, { ...read(PLANS), [key]: plan });

/**
 * 시험이 둘 이상이면 하루씩 번갈아 — 오늘 이미 정했으면 그 시험, 어제 것을 덜 했으면 그대로, 다 했으면 다음 시험.
 * 처음에는 맨 앞 시험.
 */
export function turnOf(exams: readonly ExamId[], unfinished: (exam: ExamId) => boolean, now = Date.now()): ExamId | null {
  if (exams.length < 2) return exams[0] ?? null;
  const kept = read(TURN) as { day?: string; exam?: ExamId };
  const at = exams.indexOf(kept.exam as ExamId);
  const today = dayOf(now);
  const exam = at < 0 ? exams[0]! : kept.day === today || unfinished(exams[at]!) ? exams[at]! : exams[(at + 1) % exams.length]!;
  if (kept.day !== today || kept.exam !== exam) write(TURN, { day: today, exam });
  return exam;
}
