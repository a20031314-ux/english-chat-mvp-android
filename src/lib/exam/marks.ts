import type { RecordIndex } from "./records.ts";

/**
 * 이 폰 기록의 표시(localStorage) — 누구 계정 것인지, 줄마다 언제 바뀌었는지(지웠으면 음수).
 * 기록을 쓰는 곳(items·scripts·opic/store·scenes·reading·vocabulary)이 바꿀 때마다 남기고, 계정과 맞추는 것은 sync.ts.
 */
const KEY = "examMarks.v1";
export type Marks = { owner: string | null; rows: RecordIndex; /** 여러 단어가 든 줄(k:) — 서버 것을 마지막으로 합쳤거나 보낸 때. */ seen?: RecordIndex };

export function readMarks(): Marks {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "{}") as Partial<Marks> | null;
    return { owner: typeof raw?.owner === "string" ? raw.owner : null, rows: raw?.rows && typeof raw.rows === "object" ? raw.rows : {}, seen: raw?.seen && typeof raw.seen === "object" ? raw.seen : {} };
  } catch {
    return { owner: null, rows: {} };
  }
}

export function writeMarks(marks: Marks): void {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(marks));
  } catch {
    // 못 쓰면 기록이 스스로 가진 때로 맞춘다.
  }
}

/** local = 이 폰에서 바꿈, synced = 계정에서 받아 바뀜(열린 화면은 다시 읽는다). */
export type RecordsEvent = "local" | "synced";
const listeners = new Set<(event: RecordsEvent) => void>();
export function onExamRecords(listener: (event: RecordsEvent) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
export const tellExamRecords = (event: RecordsEvent): void => listeners.forEach((listener) => listener(event));

/** 이 폰에서 바꾸거나 지운 줄. 시계가 뒤처진 폰에서도 고친 것이 이기게 앞의 표시보다 늘 늦게. */
export function markRecords(changed: readonly string[], removed: readonly string[] = [], now = Date.now()): void {
  if (!changed.length && !removed.length) return;
  const marks = readMarks();
  const later = (key: string) => Math.max(now, Math.abs(marks.rows[key] ?? 0) + 1);
  for (const key of changed) marks.rows[key] = later(key);
  for (const key of removed) marks.rows[key] = -later(key);
  writeMarks(marks);
  tellExamRecords("local");
}
