/**
 * 쓰는 문제를 답한 뒤: 정해 둔 답이 맞는 이유(앱 언어)와, 그 자리에 같이 맞는 다른 답.
 * 서버(/api/curriculum/blank-note)가 문제마다 한 번 만들고, 학습자 자신의 줄은 저장하지 않는다.
 */

export type BlankNote = { why: string; alts: string[] };

export type BlankNoteAsk = {
  language: string;
  ui: string;
  kind: "blank" | "fix";
  sentence: string;
  answer: string;
  meaning?: string;
  /** 대화 채우기: 그 줄 앞 대화. 있으면 학습자 문장이라 서버에 남기지 않는다. */
  context?: string;
  /** 학습자 자신의 줄 — 서버가 저장하지 않는다. */
  mine?: boolean;
};

const EMPTY: BlankNote = { why: "", alts: [] };

const same = (a: string, b: string) => a.normalize("NFC").toLocaleLowerCase() === b.normalize("NFC").toLocaleLowerCase();

const clip = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** 모델 JSON → 이유 한 줄과 다른 답 둘까지. 정해 둔 답과 같은 꼴·빈 칸은 뺀다. 순수. */
export function parseBlankNote(raw: unknown, answer: string): BlankNote {
  if (!raw || typeof raw !== "object") return EMPTY;
  const row = raw as Record<string, unknown>;
  const why = clip(row.why, 180);
  const alts: string[] = [];
  for (const key of ["alt_1", "alt_2"]) {
    const one = clip(row[key], 80);
    if (!one || same(one, answer) || alts.some((had) => same(had, one))) continue;
    alts.push(one);
  }
  return { why, alts };
}

export function blankNoteKey(ask: BlankNoteAsk): string {
  return JSON.stringify([ask.language, ask.ui, ask.kind, ask.sentence, ask.answer, ask.meaning ?? "", ask.context ?? ""]);
}
