// 단어 그림 — 같은 뜻(개념)은 언어가 달라도 그림 하나. 파일은 public/word-pictures.
// 그림이 없는 개념(그리지 않은 것)은 빼 둔다. 퀴즈는 이 표에 있는 표제어만 그림으로 낸다.

import data from "./wordPictures.json" with { type: "json" };

type PictureConcept = { id: string; file: string; words: Record<string, string[]> };

/** 개념은 있어도 그림 파일이 없는 것 — 퀴즈가 빈 그림을 가리키지 않게. */
const NO_FILE = new Set([
  "marijuana", "intercourse", "condom", "attacker", "overdose", "playboy", "nipple", "morphine",
]);

const byLemma = new Map<string, string>();
/** 언어마다 그림 하나(개념)와 그 언어 표제어. 같은 그림의 다른 표제어는 한 문제에 쓴다. */
const conceptsByLang = new Map<string, { id: string; lemmas: string[] }[]>();
for (const concept of (data as { concepts: PictureConcept[] }).concepts) {
  if (NO_FILE.has(concept.id) || !concept.file) continue;
  for (const [lang, words] of Object.entries(concept.words)) {
    const lemmas = [...new Set(words.filter(Boolean))];
    if (!lemmas.length) continue;
    const list = conceptsByLang.get(lang) ?? [];
    list.push({ id: concept.id, lemmas });
    conceptsByLang.set(lang, list);
    for (const word of lemmas) byLemma.set(`${lang}\n${word}`, concept.file);
  }
}

/** 이 학습 언어에 그림이 있는 개념, 표에 있는 순서. */
export function pictureConcepts(language: string): readonly { id: string; lemmas: string[] }[] {
  return conceptsByLang.get(language) ?? [];
}

/** 이 학습 언어의 이 표제어에 붙은 그림 파일 이름. 없으면 null(그 언어 표제어가 안 묶인 것 포함). */
export function pictureFile(language: string, word: string): string | null {
  return byLemma.get(`${language}\n${word}`) ?? null;
}

/** 한 번 그림으로 낸 표제어의 asked 표식. 예문과 안 겹치게 빈 문자로 시작한다. */
export const PICTURE_MARK = "\u0000picture";
