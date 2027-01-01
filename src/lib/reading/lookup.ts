import { baseCandidates, irregularForms } from "../curriculum/dictNotes.ts";
import type { DictEntry } from "../curriculum/dictionary.ts";

/** 글에 나온 꼴 → 단어 사전의 원래 꼴(boasting → boast, left → leave). 불규칙 꼴이 먼저 — left를 "왼쪽"으로 읽지 않게. */
export function headOf(form: string, bank: ReadonlyMap<string, DictEntry>, irregular: ReadonlyMap<string, string>): DictEntry | null {
  const plain = form.replaceAll("’", "'").toLowerCase();
  for (const one of [irregular.get(plain), ...baseCandidates("en", plain, irregular)]) {
    const hit = one ? bank.get(one) : undefined;
    if (hit) return hit;
  }
  return null;
}

let book: Promise<{ bank: Map<string, DictEntry>; irregular: Map<string, string> }> | null = null;
/** 영어 단어 사전과 불규칙 꼴 — 처음 한 번 불러온다. */
export function loadBook() {
  book ??= (async () => {
    const [{ loadDictionary }, { loadWordTraits }] = await Promise.all([import("../curriculum/dictionaryLoad.ts"), import("../curriculum/wordTraits.ts")]);
    const [entries, traits] = await Promise.all([loadDictionary("en"), loadWordTraits("en")]);
    const bank = new Map<string, DictEntry>();
    for (const one of entries) if (!bank.has(one.word.toLowerCase())) bank.set(one.word.toLowerCase(), one);
    return { bank, irregular: new Map(Object.entries(irregularForms(traits)).map(([form, base]) => [form.toLowerCase(), base.toLowerCase()])) };
  })();
  book.catch(() => (book = null));
  return book;
}
