import { markRecords } from "./exam/marks.ts";

/**
 * 한 번 학습한 것과 학습한 때(사용자 2027-01-01 "한번 학습한것들은 다 표시해줘" · "언제 학습했는지도 기록해줘").
 * 단어·표현·문법·문제·모의고사·스크립트·영상·글·통화 상황을 한 가지로: 항목마다 처음과 마지막으로 학습한 때.
 * 이 폰에 두고, 로그인했으면 계정에도(exam/sync.ts). 기록을 지워도 학습한 사실은 남는다.
 *
 * 남기기 noteStudied · 읽기 studiedOn(화면에서는 useStudied.ts) · 모두 studiedItems · 날짜 글 studiedDay
 * 이름(id): item `toeic:<문제>`·`toefl:<문제>`·`opic:<질문>` · mock `opic:<회차 번호>` · script 모범답안이나 내 스크립트 id · clip 영상 id · read 글 id
 *   · scene sceneStudyId(tutors/scenes.ts) · word 사전 표제어 · expression·grammar·frame 학습 열쇠에서 앞 글자(`e|`…)를 뺀 것
 */
export const STUDIED_KINDS = ["word", "expression", "grammar", "frame", "item", "mock", "script", "clip", "read", "scene"] as const;
export type StudiedKind = (typeof STUDIED_KINDS)[number];
/** 처음과 마지막으로 학습한 때(밀리초). 0 = 학습했지만 때를 모름(때를 남기기 전의 기록). */
export type Studied = { first: number; last: number };
export type StudiedItem = Studied & { kind: StudiedKind; language: string; id: string };

/** 저장은 초로 — [처음, 마지막]. */
type Span = [number, number];
type Group = Map<string, Span>;

const KEY = "studied.v1";
/** 계정에 넣을 때 한 갈래를 나누는 줄 수 — 단어 하나를 더할 때 전부 다시 보내지 않게. 바꾸면 계정의 줄과 어긋난다. */
const SHARDS = 16;
const ID_MAX = 120;

/** 한 항목의 두 기록을 합친다 — 더 이른 처음, 더 늦은 마지막. 0(모름)은 아는 쪽에 진다. */
const joined = (a: Span | undefined, b: Span): Span => (a ? [a[0] && b[0] ? Math.min(a[0], b[0]) : a[0] || b[0], Math.max(a[1], b[1])] : b);
const sameSpan = (a: Span | undefined, b: Span) => a?.[0] === b[0] && a[1] === b[1];

function cleanGroup(raw: unknown): Group {
  const group: Group = new Map();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return group;
  for (const [id, span] of Object.entries(raw)) {
    if (!id || id.length > ID_MAX || !Array.isArray(span)) continue;
    const [first, last] = span as unknown[];
    if (Number.isSafeInteger(first) && Number.isSafeInteger(last) && (first as number) >= 0 && (last as number) >= (first as number)) group.set(id, [first as number, last as number]);
  }
  return group;
}

/** 계정의 한 줄 두 벌을 합친다(서버) — 어느 기기에서 학습했든 남는다. */
export function joinStudied(a: unknown, b: unknown): Record<string, Span> {
  const all = cleanGroup(a);
  for (const [id, span] of cleanGroup(b)) all.set(id, joined(all.get(id), span));
  return Object.fromEntries(all);
}

// ── 이 폰 ───────────────────────────────────────────────────────────────────────────────────────

/** 읽은 것은 들고 있는다 — 목록 한 화면이 수백 번 물어본다. 저장소가 바뀌면 다시 읽는다. */
let held: { store: Storage | undefined; groups: Map<string, Group> } | null = null;
let version = 0;
const listeners = new Set<() => void>();

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

function groups(): Map<string, Group> {
  const store = storage();
  if (held && held.store === store) return held.groups;
  let raw: unknown = null;
  try {
    raw = JSON.parse(store?.getItem(KEY) ?? "null");
  } catch {
    // 읽지 못하면 빈 것으로.
  }
  held = { store, groups: new Map(Object.entries(raw && typeof raw === "object" ? raw : {}).map(([name, group]) => [name, cleanGroup(group)])) };
  return held.groups;
}

function changed(): void {
  version += 1;
  listeners.forEach((listener) => listener());
}

function save(): void {
  try {
    storage()?.setItem(KEY, JSON.stringify(Object.fromEntries([...groups()].map(([name, group]) => [name, Object.fromEntries(group)]))));
  } catch {
    // 자리가 모자라면 앱을 닫을 때까지만.
  }
  changed();
}

// 다른 창에서 학습했으면 다시 읽는다 — 들고 있던 것으로 덮지 않게.
globalThis.window?.addEventListener?.("storage", (event) => {
  if (event.key !== KEY && event.key !== null) return;
  held = null;
  changed();
});

const groupName = (kind: StudiedKind, language: string) => `${kind}.${language}`;
const cleanId = (id: string) => id.normalize("NFC").trim();

function shardOf(id: string): number {
  let hash = 0;
  for (let at = 0; at < id.length; at += 1) hash = (hash * 31 + id.charCodeAt(at)) >>> 0;
  return hash % SHARDS;
}
const rowKey = (name: string, id: string) => `d:${name}.${shardOf(id)}`;

/** 여럿을 한 번에. at을 안 주면 지금, 0이면 때를 모름. */
export function noteAllStudied(items: readonly { kind: StudiedKind; id: string; language?: string; at?: number }[]): void {
  const all = groups();
  const rows = new Set<string>();
  for (const one of items) {
    const id = cleanId(one.id);
    if (!id || id.length > ID_MAX) continue;
    const name = groupName(one.kind, one.language ?? "en");
    const group = all.get(name) ?? new Map<string, Span>();
    const at = Math.max(0, Math.floor((one.at ?? Date.now()) / 1000));
    const before = group.get(id);
    const next = joined(before, [at, at]);
    if (sameSpan(before, next)) continue;
    all.set(name, group.set(id, next));
    rows.add(rowKey(name, id));
  }
  if (!rows.size) return;
  save();
  markRecords([...rows]);
}

/** 학습함 — 다시 부르면 마지막 때만 바뀐다. */
export function noteStudied(kind: StudiedKind, id: string, language = "en"): void {
  noteAllStudied([{ kind, id, language }]);
}

/** 학습한 적이 없으면 null. */
export function studiedOn(kind: StudiedKind, id: string, language = "en"): Studied | null {
  const span = groups().get(groupName(kind, language))?.get(cleanId(id));
  return span ? { first: span[0] * 1000, last: span[1] * 1000 } : null;
}

/** 학습한 것 모두, 마지막으로 학습한 것부터. since를 주면 그때부터의 것만(오늘 학습). */
export function studiedItems(since = 0): StudiedItem[] {
  const out: StudiedItem[] = [];
  for (const [name, group] of groups()) {
    const cut = name.indexOf(".");
    const kind = name.slice(0, cut) as StudiedKind;
    for (const [id, [first, last]] of group) if (last * 1000 >= since) out.push({ kind, language: name.slice(cut + 1), id, first: first * 1000, last: last * 1000 });
  }
  return out.sort((a, b) => b.last - a.last);
}

/** 화면에 적는 날짜 — 오늘 · 어제 · 12월 30일 · 해가 일 년 넘게 지났으면 연도까지. 때를 모르면 빈 글. */
export function studiedDay(at: number, locale: string, now = Date.now()): string {
  if (!at) return "";
  const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(now) - midnight(at)) / 86_400_000);
  if (days <= 1) return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-Math.max(0, days), "day");
  return new Date(at).toLocaleDateString(locale, { month: "short", day: "numeric", ...(days > 365 ? { year: "numeric" } : {}) });
}

/** 바뀔 때 알림과 지금 판 번호 — useStudied.ts가 쓴다. */
export function onStudied(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
export const studiedVersion = (): number => version;

// ── 계정과 맞추기(exam/sync.ts) ─────────────────────────────────────────────────────────────────

/** 계정에 넣을 줄 — [열쇠, 가장 늦게 학습한 때, 값]. */
export function studiedRows(): [string, number, Record<string, Span>][] {
  const rows = new Map<string, { at: number; ids: [string, Span][] }>();
  for (const [name, group] of groups()) {
    for (const [id, span] of group) {
      const key = rowKey(name, id);
      const row = rows.get(key) ?? { at: 1, ids: [] };
      row.at = Math.max(row.at, span[1] * 1000);
      row.ids.push([id, span]);
      rows.set(key, row);
    }
  }
  return [...rows].map(([key, { at, ids }]) => [key, at, Object.fromEntries(ids)]);
}

/** 계정에서 받은 줄을 합친다. 이 폰에만 있던 것이 있어 다시 보내야 하는 줄의 열쇠를 돌려준다. */
export function mergeStudied(given: readonly (readonly [string, unknown])[]): string[] {
  if (!given.length) return [];
  const all = groups();
  const again: string[] = [];
  for (const [key, value] of given) {
    const name = key.slice(2, key.lastIndexOf("."));
    const kind = name.slice(0, name.indexOf("."));
    if (!STUDIED_KINDS.includes(kind as StudiedKind)) continue;
    const theirs = cleanGroup(value);
    const group = all.get(name) ?? new Map<string, Span>();
    for (const [id, span] of theirs) group.set(id, joined(group.get(id), span));
    all.set(name, group);
    if ([...group].some(([id, span]) => rowKey(name, id) === key && !sameSpan(theirs.get(id), span))) again.push(key);
  }
  save();
  return again;
}

export function clearStudied(): void {
  try {
    storage()?.removeItem(KEY);
  } catch {
    // 막혀 있으면 남긴 것도 없다.
  }
  held = null;
  changed();
}
