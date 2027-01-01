/**
 * 읽기 — 저작권이 끝난 책과 CC BY 논문을 짧은 글로 나눈 것(사용자 2027-01-01 "서적, 논문같은거" · "별도 탭으로 만들어줘").
 *
 * - 원본·해석·주석은 scripts/reading/works/, 만들기는 scripts/reading/build.mjs. 목록은 works.json(앱에 듦), 글 하나는 public/reading/<id>.json(열 때 받음).
 * - 읽던 자리와 다 읽은 글은 이 폰에(로그인했으면 계정에도). 점수·개수는 화면에 내지 않는다.
 * - 뉴스는 서버가 하루 한 편씩 더한다(server/newsMake.ts, /api/reading/news). 받은 목록은 이 폰에 두어 오프라인에서도 보이고, 앱에 든 작품과 한 목록으로 쓴다.
 */
import { apiUrl } from "../apiBase.ts";
import { markRecords } from "../exam/marks.ts";
import { noteStudied } from "../studied.ts";
import { listWordSpans } from "../textTokens.ts";
import works from "./works.json" with { type: "json" };

/** 자료 종류(사용자 2027-01-01 "문학, 독서, 논문 등") — 문학 = 소설·우화·수필, 독서 = 교양서·교과서, 뉴스 = Global Voices 기사, 논문. */
export const KINDS = ["literature", "general", "news", "paper"] as const;
export type Kind = (typeof KINDS)[number];
/** 작품 하나. level 1 쉬움 · 2 중간 · 3 어려움, grammar = 그 글에 자주 나오는 문법, words = 어떤 단어가 많은지. */
export type Work = {
  id: string;
  kind: Kind;
  title: string;
  author: string;
  /** 번역된 기사의 옮긴이. */
  translator?: string;
  year: number;
  /** 뉴스만 — 기사가 나온 날(YYYY-MM-DD)과 매체. 글 맨 위에 글쓴이와 함께 밝힌다. */
  date?: string;
  publisher?: string;
  /** 서버가 더한 뉴스만 — 더한 날. */
  added?: string;
  url: string;
  license: string;
  /** CC BY면 이용 조건 주소 — 글 끝에 밝힌다. 저작권이 끝난 책은 없음. */
  licenseUrl?: string;
  level: number;
  topic: string;
  words: string;
  grammar: string[];
  parts: { title?: string; first: string }[];
};
/** 문장 하나. k = 한국어 해석, w = 어려운 낱말 [글에 나온 꼴, 뜻], n = 📕 주석 [글에 나온 말, 뜻, 언제 쓰는 말인지]. */
export type ReadLine = { t: string; k: string; w?: [string, string][]; n?: [string, string, string][] };
export type Piece = { id: string; ps: ReadLine[][] };

export const WORKS = works as Work[];
/** 처음 보이는 글 — 가장 쉬운 작품의 첫 편. */
export const FIRST = `${WORKS[0]!.id}-1`;

export type Part = { id: string; work: Work; index: number; title?: string; first: string };
const NEWS_KEY = "readNews.v1";
/** 서버가 더한 뉴스의 글 이름. 목록을 아직 못 받았어도 읽은 기록은 지우지 않는다. */
const NEWS_PART = /^gv\d+-\d+$/;
let news: { raw: string | null; works: Work[] } = { raw: null, works: [] };
const isWork = (one: unknown): one is Work => {
  const work = one as Partial<Work> | null;
  return Boolean(work && typeof work.id === "string" && /^gv\d+$/.test(work.id) && work.kind === "news" && typeof work.title === "string" && typeof work.author === "string" && Array.isArray(work.grammar) && Array.isArray(work.parts) && work.parts.length && work.parts.every((part) => typeof part?.first === "string"));
};
/** 서버가 더한 뉴스 — 새것부터. 앱에 이미 든 기사는 뺀다. */
function serverNews(): Work[] {
  let raw: string | null = null;
  try {
    raw = globalThis.localStorage?.getItem(NEWS_KEY) ?? null;
    if (raw !== news.raw) {
      const rows: unknown = JSON.parse(raw ?? "[]");
      news = { raw, works: Array.isArray(rows) ? rows.filter(isWork).filter((work) => !WORKS.some((one) => one.id === work.id)) : [] };
    }
  } catch {
    news = { raw, works: [] };
  }
  return news.works;
}
export const allWorks = (): Work[] => [...serverNews(), ...WORKS];
/** 서버 목록을 받아 이 폰에 둔다. 바뀌었으면 true, 못 받으면 있던 것 그대로. */
export async function refreshNews(): Promise<boolean> {
  try {
    const response = await fetch(apiUrl("/api/reading/news"));
    const got = response.ok ? ((await response.json()) as { works?: unknown }).works : null;
    if (!Array.isArray(got)) return false;
    const raw = JSON.stringify(got.filter(isWork));
    if (raw === (globalThis.localStorage?.getItem(NEWS_KEY) ?? "[]")) return false;
    globalThis.localStorage?.setItem(NEWS_KEY, raw);
    return true;
  } catch {
    return false;
  }
}

export function partOf(id: string): Part | null {
  const cut = id.lastIndexOf("-");
  const work = allWorks().find((one) => one.id === id.slice(0, cut));
  const index = Number(id.slice(cut + 1)) - 1;
  const part = work?.parts[index];
  return work && part ? { id, work, index, ...part } : null;
}
export const partIds = (work: Work): string[] => work.parts.map((_, index) => `${work.id}-${index + 1}`);

const loaded = new Map<string, Promise<Piece>>();
export function loadPiece(id: string): Promise<Piece> {
  const kept = loaded.get(id);
  if (kept) return kept;
  const next = fetch(partOf(id)?.work.added ? apiUrl(`/api/reading/news?id=${id}`) : `/reading/${id}.json`).then((response) => {
    if (!response.ok) throw new Error(`reading ${response.status}`);
    return response.json() as Promise<Piece>;
  });
  loaded.set(id, next);
  // 실패는 남기지 않는다 — 다시 누르면 다시 받는다.
  next.catch(() => loaded.delete(id));
  return next;
}

// ── 고르기 ──────────────────────────────────────────────────────────────────────────────────────

export const GROUPS = ["level", "topic", "words", "grammar"] as const;
export type Group = (typeof GROUPS)[number];
export type Filter = Partial<Record<Group, string>>;

const valuesOf = (work: Work, group: Group): string[] => (group === "grammar" ? work.grammar : [String(work[group])]);
export function findWorks(kind: Kind, filter: Filter): Work[] {
  return allWorks().filter((work) => work.kind === kind && GROUPS.every((group) => !filter[group] || valuesOf(work, group).includes(filter[group]!)));
}
/** 그 갈래에서 고를 수 있는 값 — 다른 갈래에서 고른 것과 같이 걸었을 때 글이 있는 것만. */
export function choicesOf(kind: Kind, filter: Filter, group: Group, order: readonly string[]): string[] {
  const has = new Set(findWorks(kind, { ...filter, [group]: undefined }).flatMap((work) => valuesOf(work, group)));
  return order.filter((value) => has.has(value));
}

// ── 문장을 낱말로 ───────────────────────────────────────────────────────────────────────────────

/** 낱말 자리. 붙임표로 이은 말(light-year)은 하나로. */
export function wordSpans(text: string): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  for (const { start, end } of listWordSpans(text)) {
    const last = out.at(-1);
    if (last && /^[-‐‑]$/.test(text.slice(last.end, start))) last.end = end;
    else out.push({ start, end });
  }
  return out;
}

export type Token = { text: string; /** 낱말이면 문장 안의 자리. */ at: number | null };
/** 📕 주석이 붙은 곳(note = line.n 번호)과 아닌 곳. 이어 붙이면 원문 그대로. */
export type Segment = { note: number | null; tokens: Token[] };
export function segmentsOf(line: Pick<ReadLine, "t" | "n">): Segment[] {
  const { t } = line;
  const words = wordSpans(t);
  const notes = (line.n ?? [])
    .map(([phrase], note) => ({ note, start: t.indexOf(phrase), end: t.indexOf(phrase) + phrase.length }))
    .filter((one) => one.start >= 0)
    .sort((a, b) => a.start - b.start);
  const segments: Segment[] = [];
  const push = (note: number | null, from: number, to: number) => {
    if (to <= from) return;
    const tokens: Token[] = [];
    let at = from;
    for (const word of words) {
      if (word.start < at || word.end > to) continue;
      if (word.start > at) tokens.push({ text: t.slice(at, word.start), at: null });
      tokens.push({ text: t.slice(word.start, word.end), at: word.start });
      at = word.end;
    }
    if (at < to) tokens.push({ text: t.slice(at, to), at: null });
    segments.push({ note, tokens });
  };
  let at = 0;
  for (const one of notes) {
    if (one.start < at) continue;
    push(null, at, one.start);
    push(one.note, one.start, one.end);
    at = one.end;
  }
  push(null, at, t.length);
  return segments;
}

const fold = (text: string) => text.toLowerCase().replaceAll("’", "'");
/** 이 글에 써 둔 낱말 뜻. */
export function glossIn(line: Pick<ReadLine, "w">, form: string): string | null {
  return line.w?.find(([word]) => fold(word) === fold(form))?.[1] ?? null;
}

// ── 이 폰에 남는 것(로그인했으면 계정에도 — exam/sync.ts) ────────────────────────────────────────────

const PLACE_KEY = "readPlace.v1";
/** 계정과 맞추는 줄 이름(exam/records.ts) — 읽던 자리 하나와 다 읽은 글마다 하나. */
const NOW = "r:now";
const doneKey = (id: string) => `r:${id}`;
/** s = 그 글의 몇 번째 문장, line = 그 문장, at = 읽은 때. */
export type Spot = { id: string; s: number; line: string; at: number };
export type Place = { now: Spot | null; done: string[] };

export function cleanPlace(raw: unknown): Place {
  const row = (raw ?? {}) as { now?: Partial<Spot> | null; done?: unknown };
  const now = row.now;
  return {
    now:
      now && typeof now.id === "string" && (partOf(now.id) || NEWS_PART.test(now.id))
        ? { id: now.id, s: Number.isInteger(now.s) && now.s! >= 0 ? now.s! : 0, line: typeof now.line === "string" && now.line ? now.line : (partOf(now.id)?.first ?? ""), at: typeof now.at === "number" ? now.at : 1 }
        : null,
    done: Array.isArray(row.done) ? [...new Set(row.done)].filter((id): id is string => typeof id === "string" && (NEWS_PART.test(id) || Boolean(partOf(id)))) : [],
  };
}
export function readPlace(): Place {
  try {
    return cleanPlace(JSON.parse(globalThis.localStorage?.getItem(PLACE_KEY) ?? "null"));
  } catch {
    return cleanPlace(null);
  }
}
function write(place: Place): void {
  try {
    globalThis.localStorage?.setItem(PLACE_KEY, JSON.stringify(place));
  } catch {
    // 저장이 막힌 기기에서는 이번에만.
  }
}

/** 읽던 글(없으면 첫 글) — 탭의 큰 카드와 홈이 같이 쓴다. at 0 = 아직 읽은 적 없음. */
export function readingNow(): { id: string; title: string; author: string; line: string; at: number } {
  const { now: kept } = readPlace();
  // 읽던 기사가 내려갔거나 아직 목록을 못 받았으면 첫 글.
  const now = kept && partOf(kept.id) ? kept : null;
  const part = partOf(now?.id ?? FIRST)!;
  return { id: part.id, title: part.work.title, author: part.work.author, line: now?.line ?? part.first, at: now?.at ?? 0 };
}

/** 지금 읽는 자리. 넘길 때마다 부르고, 계정에 보낼 표시는 글을 열고 닫을 때만(mark). */
export function keepSpot(id: string, s: number, line: string, mark = false): void {
  write({ ...readPlace(), now: { id, s, line, at: Date.now() } });
  if (mark) markRecords([NOW]);
}
export function finishPart(id: string): void {
  noteStudied("read", id);
  const place = readPlace();
  if (place.done.includes(id)) return;
  write({ ...place, done: [...place.done, id] });
  markRecords([doneKey(id)]);
}
export const workDone = (work: Work, done: readonly string[]): boolean => partIds(work).every((id) => done.includes(id));

/** 다 읽은 뒤의 글: 그 작품의 다음 편 → 같은 종류에서 아직 안 읽은 작품의 안 읽은 첫 편. 없으면 null. */
export function nextPart(id: string, done: readonly string[]): string | null {
  const { work, index } = partOf(id)!;
  const ids = partIds(work);
  if (ids[index + 1]) return ids[index + 1]!;
  const same = allWorks().filter((one) => one.kind === work.kind);
  const at = same.findIndex((one) => one.id === work.id);
  for (const one of [...same.slice(at + 1), ...same.slice(0, at)]) {
    const fresh = partIds(one).find((part) => !done.includes(part));
    if (fresh) return fresh;
  }
  return null;
}

export function readingRows(): [string, unknown][] {
  const { now, done } = readPlace();
  return [...(now ? [[NOW, now] as [string, unknown]] : []), ...done.map((id): [string, unknown] => [doneKey(id), { id }])];
}
/** 계정에서 받은 것을 합친다. 다 읽은 글은 글마다 한 줄이라 어느 폰에서 읽었든 더해진다. */
export function mergeReading(rows: readonly (readonly [string, unknown])[]): void {
  if (!rows.length) return;
  const place = readPlace();
  const now = rows.find(([key]) => key === NOW)?.[1];
  const done = rows.filter(([key]) => key !== NOW).map(([, value]) => (value as { id?: unknown } | null)?.id);
  write(cleanPlace({ now: now ?? place.now, done: [...place.done, ...done] }));
}
export function clearReading(): void {
  try {
    globalThis.localStorage?.removeItem(PLACE_KEY);
  } catch {
    // 막혀 있으면 남긴 것도 없다.
  }
}

const KOREAN_KEY = "readKorean.v1";
/** 문단 아래 한국어 해석 — 켠 적이 없으면 꺼짐(먼저 영어로 읽게). */
export function readKorean(): boolean {
  try {
    return globalThis.localStorage?.getItem(KOREAN_KEY) === "1";
  } catch {
    return false;
  }
}
export function writeKorean(on: boolean): void {
  try {
    globalThis.localStorage?.setItem(KOREAN_KEY, on ? "1" : "0");
  } catch {
    // 이번에만.
  }
}
