import type { ExamId } from "../exams.ts";
import type { StudiedItem, StudiedKind } from "../studied.ts";
import { dayOf } from "./today.ts";

/**
 * 홈의 칸 차례 — 처음에는 고른 시험에 맞춰, 그 뒤에는 쓰는 대로(사용자 2027-01-01 "점차 사용자한테 맞춘 알고리즘").
 * 지난 14일 동안 그 칸의 것을 학습한 날을 센다. 아래 칸이 바로 위 칸보다 이틀 이상 많으면 하루에 한 자리만 올라간다.
 * 쓰는 동안에는 움직이지 않고 그날 처음 열 때만. 이 폰에만 둔다.
 */
export type Shelf = "exam" | "video" | "reading" | "talk";

const FIRST: Record<ExamId | "none", readonly Shelf[]> = {
  opic: ["exam", "video", "reading", "talk"],
  toeic: ["exam", "reading", "video", "talk"],
  toefl: ["exam", "reading", "video", "talk"],
  none: ["video", "talk", "reading"],
};
const DAYS = 14;
const LEAD = 2;
const KEY = "homeOrder.v1";

const OF: Partial<Record<StudiedKind, Shelf>> = { item: "exam", mock: "exam", script: "exam", clip: "video", read: "reading", scene: "talk" };

/** 칸마다 지난 14일에 쓴 날 수. */
export function usedDays(items: readonly StudiedItem[], calls: readonly number[], now = Date.now()): Record<Shelf, number> {
  const from = new Date(now).setHours(0, 0, 0, 0) - (DAYS - 1) * 86_400_000;
  const days: Record<Shelf, Set<string>> = { exam: new Set(), video: new Set(), reading: new Set(), talk: new Set() };
  for (const { kind, last } of items) if (last >= from && OF[kind]) days[OF[kind]!].add(dayOf(last));
  for (const at of calls) if (at >= from) days.talk.add(dayOf(at));
  return { exam: days.exam.size, video: days.video.size, reading: days.reading.size, talk: days.talk.size };
}

/** 하루에 한 자리 — 위에서부터 처음 만난 자리 하나만 바꾼다. */
export function stepOrder(order: readonly Shelf[], days: Record<Shelf, number>): Shelf[] {
  const next = [...order];
  for (let at = 1; at < next.length; at += 1) {
    if (days[next[at]!] >= days[next[at - 1]!] + LEAD) {
      [next[at - 1], next[at]] = [next[at]!, next[at - 1]!];
      break;
    }
  }
  return next;
}

/** 오늘의 차례. 고른 시험이 바뀌면 그 시험의 처음 차례로. */
export function shelfOrder(main: ExamId | "none", days: Record<Shelf, number>, now = Date.now()): Shelf[] {
  const first = FIRST[main];
  let kept: { main?: string; day?: string; order?: Shelf[] } = {};
  try {
    kept = (JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null") as typeof kept | null) ?? {};
  } catch {
    // 못 읽으면 처음 차례로.
  }
  const same = kept.main === main && Array.isArray(kept.order) && kept.order.length === first.length && first.every((one) => kept.order!.includes(one));
  const today = dayOf(now);
  if (same && kept.day === today) return kept.order!;
  const order = same ? stepOrder(kept.order!, days) : [...first];
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify({ main, day: today, order }));
  } catch {
    // 막힌 기기에서는 처음 차례 그대로.
  }
  return order;
}

/** 안 한 것을 앞에, 한 번 학습한 것은 뒤에. 차례는 그대로. */
export const freshFirst = <T>(list: readonly T[], learned: (one: T) => boolean): T[] => [...list.filter((one) => !learned(one)), ...list.filter(learned)];
