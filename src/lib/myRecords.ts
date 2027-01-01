/**
 * MY의 기록 — 종류가 다른 기록(시험 결과 · 스크립트 · 통화 · 영상 · 글 · 단어)을 한 줄 모양으로 놓고 날짜순으로 묶고 찾는다(순수 모듈).
 * 이름을 붙이고 여는 것은 화면(components/my/Records.tsx)이 한다.
 */
export const RECORD_KINDS = ["exam", "script", "call", "clip", "read", "word"] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export type RecordEntry<Open> = {
  key: string;
  kind: RecordKind;
  /** 그 종류만 볼 때의 묶음 — 시험의 id, 스크립트의 유형. */
  group?: string;
  /** 마지막으로 한 때(밀리초). 0 = 때를 모름 — 날짜순에는 없고 그 종류의 목록 끝에. */
  at: number;
  title: string;
  /** 제목이 학습 언어인가. */
  foreign?: boolean;
  sub?: string;
  /** 제목과 보조 줄 밖에서 찾을 글(대본 · 답 · 문제). */
  text?: readonly string[];
  open: Open;
  /** 같은 날 여럿이면 한 카드로 묶는 것(푼 문제 · 단어) — 묶음의 이름과 묶음을 여는 것. */
  many?: { of: string; open: Open };
};

const dayOf = (at: number) => new Date(at).setHours(0, 0, 0, 0);

/** 새것부터, 날마다. 푼 문제와 단어는 하루에 한 카드 — 문제는 유형 이름을 모두, 단어는 마지막 단어 아래에 나머지를. */
export function daysOf<Open>(entries: readonly RecordEntry<Open>[]): { at: number; list: RecordEntry<Open>[] }[] {
  const days: { at: number; list: RecordEntry<Open>[] }[] = [];
  const held = new Map<string, { card: RecordEntry<Open>; titles: string[] }>();
  for (const one of newest(entries)) {
    if (!one.at) continue;
    const day = dayOf(one.at);
    if (days.at(-1)?.at !== day) days.push({ at: day, list: [] });
    const { list } = days.at(-1)!;
    const name = one.many ? `${day}:${one.many.of}` : "";
    const group = held.get(name);
    if (!group) {
      const card = { ...one };
      list.push(card);
      if (one.many) held.set(name, { card, titles: [one.title] });
      continue;
    }
    const { card, titles } = group;
    card.open = one.many!.open;
    if (titles.includes(one.title)) continue;
    titles.push(one.title);
    if (one.kind === "word") card.sub = titles.slice(1).join(", ");
    else card.title = titles.join(" · ");
  }
  return days;
}

export const newest = <Open>(entries: readonly RecordEntry<Open>[]): RecordEntry<Open>[] => [...entries].sort((a, b) => b.at - a.at);

const plain = (text: string) => text.normalize("NFC").toLocaleLowerCase();
const HITS = 60;
/** 모든 기록에서 찾기 — 제목 · 보조 줄 · 그 안의 글. 안의 글에서 찾았으면 그 줄을 보조 줄로. */
export function findRecords<Open>(entries: readonly RecordEntry<Open>[], query: string): RecordEntry<Open>[] {
  const wanted = plain(query.trim());
  if (!wanted) return [];
  const hits: RecordEntry<Open>[] = [];
  for (const one of newest(entries)) {
    if (plain(one.title).includes(wanted) || plain(one.sub ?? "").includes(wanted)) hits.push(one);
    else {
      const line = one.text?.find((text) => plain(text).includes(wanted));
      if (line) hits.push({ ...one, sub: line });
    }
    if (hits.length >= HITS) break;
  }
  return hits;
}
