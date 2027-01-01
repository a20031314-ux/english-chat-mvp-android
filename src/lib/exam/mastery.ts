import { isChoice, itemsOf, lastSolved, placeInSet, readSolved, setOf, type ExamItem, type ItemExam, type Solved } from "./items.ts";
import { tellExamRecords } from "./marks.ts";
import { GOALS, goalScore, inGoal, pointsOf } from "./points.ts";

/**
 * 확실히 익힘 — 목표 범위의 항목마다, 서로 다른 날 서로 다른 문제로 세 번 맞히고 마지막은 7일 이상 뒤.
 * 틀리면 처음부터(그 자리에서 다른 문제 셋 뒤에 한 번 더 묻고, 세는 것은 다음 날부터). 익힌 것도 30일 뒤 다시 묻는다.
 */
export type Progress = { id: string; /** 센 것 — 맞힌 때와 문제. 셋이면 확실히 익힘. */ steps: { at: number; item: string }[]; /** 마지막으로 틀린 때(그 뒤 센 것이 있으면 없음). */ miss?: number; /** 마지막으로 답한 때와 맞았는지. */ at: number; right: boolean };
export type Level = "sure" | "learning" | "none";

const SURE = 3;
/** 센 것이 n개일 때 다음까지 쉬는 날. */
const REST = [1, 1, 7, 30] as const;
/** 틀린 항목을 그날 다시 묻기 전에 사이에 둘 다른 항목 수. */
const BETWEEN = 3;

/** 그날 0시에서 days일 뒤 — 폰의 날짜로 센다. */
export const dayAfter = (at: number, days: number): number => {
  const day = new Date(at);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + days).getTime();
};

export const levelOf = (one: Progress | undefined): Level => (!one?.steps.length ? "none" : one.steps.length >= SURE ? "sure" : "learning");

/** 다시 물어 셀 수 있는 때. 처음이면 지금. */
export function dueAt(one: Progress | undefined): number {
  const last = one?.steps.at(-1)?.at ?? one?.miss;
  return one && last !== undefined ? dayAfter(last, REST[Math.min(one.steps.length, SURE)]!) : 0;
}

/** 답 하나를 더한다. */
export function advance(before: Progress | undefined, id: string, item: string, right: boolean, at: number): Progress {
  if (!right) return { id, steps: [], miss: at, at, right };
  const steps = before?.steps ?? [];
  const sure = steps.length >= SURE;
  const counts = at >= dueAt(before) && (sure || !steps.some((step) => step.item === item));
  if (!counts) return { ...before!, id, steps, at, right };
  return { id, steps: [...steps.slice(0, SURE), { at, item }], at, right };
}

const keyOf = (exam: ItemExam) => `examPoints.v1.${exam}`;
const isProgress = (value: unknown): value is Progress => {
  const one = value as Progress | null;
  return Boolean(one) && typeof one!.id === "string" && typeof one!.at === "number" && Array.isArray(one!.steps) && one!.steps.every((step) => typeof step?.at === "number" && typeof step.item === "string");
};

export function readProgress(exam: ItemExam): Map<string, Progress> {
  try {
    const parsed = JSON.parse(globalThis.localStorage?.getItem(keyOf(exam)) ?? "[]") as unknown;
    return new Map((Array.isArray(parsed) ? parsed.filter(isProgress) : []).map((one) => [one.id, one]));
  } catch {
    return new Map();
  }
}

function writeProgress(exam: ItemExam, all: ReadonlyMap<string, Progress>): void {
  try {
    globalThis.localStorage?.setItem(keyOf(exam), JSON.stringify([...all.values()]));
  } catch {
    // 못 쓰면 이번 화면에만.
  }
}

/** 어디서 풀었든(유형별 학습·기록) 범위 안의 문제면 그 항목에 센다. */
export function noteProgress(exam: ItemExam, item: ExamItem, right: boolean, at = Date.now()): void {
  const id = item.point;
  if (!id || !pointsOf(exam).some((one) => one.id === id)) return;
  const all = readProgress(exam);
  writeProgress(exam, all.set(id, advance(all.get(id), id, item.id, right, at)));
  tellExamRecords("local");
}

/** 계정에서 받은 것을 합친다 — 항목마다 나중에 답한 쪽. */
export function mergeProgress(exam: ItemExam, values: readonly unknown[]): void {
  const theirs = values.filter(isProgress);
  if (!theirs.length) return;
  const all = readProgress(exam);
  for (const one of theirs) if ((all.get(one.id)?.at ?? 0) < one.at) all.set(one.id, one);
  writeProgress(exam, all);
}

export function clearProgress(exam: ItemExam): void {
  try {
    globalThis.localStorage?.removeItem(keyOf(exam));
  } catch {
    // 막혀 있으면 남긴 것도 없다.
  }
}

/**
 * 지금 물을 문제들 — 다시 물을 때가 된 항목(먼저 된 것부터) → 오늘 틀려서 한 번 더 볼 항목 → 범위의 다음 새 항목. 없으면 빈 목록(오늘 할 것을 다 함).
 * 지문이나 소리가 있으면 같은 지문에서 지금 물을 수 있는 다른 항목의 문제도 같이 묻는다.
 */
export function goalUnit(exam: ItemExam, now = Date.now(), progress: ReadonlyMap<string, Progress> = readProgress(exam), solved: readonly Solved[] = readSolved(exam), score = goalScore(exam)): ExamItem[] {
  // 새 항목은 낮은 목표의 것부터, 묶음을 돌아가며 — 문법만 이어지지 않게.
  const goal = GOALS[exam];
  const ids = (goal?.scores ?? []).filter((one) => one <= score).flatMap((top, level, scores) => {
    const groups = goal!.groups.map((group) => group.points.filter((one) => inGoal(one, top) && !(level && inGoal(one, scores[level - 1]!))).map((one) => one.id));
    return Array.from({ length: Math.max(0, ...groups.map((group) => group.length)) }, (_, at) => groups.flatMap((group) => group[at] ?? [])).flat();
  });
  const due = ids.filter((id) => progress.has(id) && dueAt(progress.get(id)) <= now).sort((a, b) => dueAt(progress.get(a)) - dueAt(progress.get(b)));
  const fresh = ids.filter((id) => !progress.has(id));
  const missed = ids.filter((id) => progress.get(id)?.right === false && dueAt(progress.get(id)) > now).sort((a, b) => progress.get(a)!.at - progress.get(b)!.at);
  const since = (id: string) => ids.filter((other) => (progress.get(other)?.at ?? 0) > progress.get(id)!.at).length;
  const id = missed.find((one) => since(one) >= BETWEEN) ?? due[0] ?? fresh[0] ?? missed[0];
  if (!id) return [];
  const last = new Map(lastSolved(solved).map((one) => [one.id, one.at]));
  /** 아직 이 항목에 세지 않은 문제 가운데 안 푼 것, 푼 지 오래된 것부터. */
  const itemFor = (point: string): ExamItem | undefined => {
    const one = progress.get(point);
    const used = new Set(levelOf(one) === "sure" ? [] : one?.steps.map((step) => step.item));
    return itemsOf(exam).filter((item) => item.point === point && !used.has(item.id)).sort((a, b) => (last.get(a.id) ?? 0) - (last.get(b.id) ?? 0))[0];
  };
  const first = itemFor(id);
  if (!first) return [];
  const set = setOf(exam, first);
  if (!set) return [first];
  const open = new Set([...due, ...fresh].filter((one) => one !== id));
  const mates = itemsOf(exam).filter((item) => {
    if (item === first) return true;
    if (!isChoice(item) || item.set !== set.id || !item.point || !open.has(item.point)) return false;
    if (progress.get(item.point)?.steps.some((step) => step.item === item.id) && levelOf(progress.get(item.point)) !== "sure") return false;
    return open.delete(item.point);
  });
  return mates.sort((a, b) => placeInSet(exam, a) - placeInSet(exam, b));
}
