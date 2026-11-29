import { learningLanguageScript, type LearningScript } from "./learningLanguages.ts";

/**
 * 해석이 문장 그대로인지(사용자 2026-11-29 "해석이 왜 영어로").
 * 앱 언어와 학습 언어의 글자가 다르면 학습 언어 구간만 떼고, 해석에 그 구간이 남아 있으면 해석으로 치지 않는다.
 */

const LETTER: Record<LearningScript, RegExp> = {
  latin: /\p{Script=Latin}/u,
  hangul: /\p{Script=Hangul}/u,
  japanese: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u,
  hanzi: /\p{Script=Han}/u,
  cyrillic: /\p{Script=Cyrillic}/u,
  arabic: /\p{Script=Arabic}/u,
  thai: /\p{Script=Thai}/u,
  devanagari: /\p{Script=Devanagari}/u,
};

const norm = (text: string) => text.normalize("NFC").toLocaleLowerCase().replace(/\s+/g, " ").trim();

function isLetter(ch: string, script: LearningScript): boolean {
  return LETTER[script].test(ch);
}

/** 학습 언어로 된 구간(앞뒤 문장부호 포함). 글자가 같은 언어 쌍은 빈 배열. */
export function targetSpans(text: string, targetLanguage: string, interfaceLanguage: string): { start: number; end: number }[] {
  const target = learningLanguageScript(targetLanguage);
  const ui = learningLanguageScript(interfaceLanguage);
  if (target === ui) return [];
  const marks = (ch: string) => isLetter(ch, target) && !isLetter(ch, ui);
  const out: { start: number; end: number }[] = [];
  let i = 0;
  while (i < text.length) {
    if (!marks(text[i] ?? "")) {
      i += 1;
      continue;
    }
    const start = i;
    let end = i + 1;
    while (end < text.length) {
      const ch = text[end] ?? "";
      if (marks(ch)) {
        end += 1;
        continue;
      }
      if (isLetter(ch, ui)) break;
      let j = end;
      while (j < text.length && !marks(text[j] ?? "") && !isLetter(text[j] ?? "", ui)) j += 1;
      if (j < text.length && marks(text[j] ?? "")) {
        end = j + 1;
        continue;
      }
      if (j === end + 1 && /[.!?…]/.test(ch)) end = j;
      break;
    }
    out.push({ start, end });
    i = end;
  }
  return out;
}

function stillTarget(gloss: string, target: LearningScript, ui: LearningScript): boolean {
  if (target === ui) return false;
  let run = 0;
  for (const ch of gloss) {
    if (isLetter(ch, target) && !isLetter(ch, ui)) {
      run += 1;
      if (run >= 4) return true;
    } else if (!/['’-]/u.test(ch)) run = 0;
  }
  return false;
}

/** 앱 언어로 된 해석이면 그 글, 원문이거나 학습 언어가 남아 있으면 빈 글. */
export function glossUsable(source: string, gloss: string, targetLanguage: string, interfaceLanguage: string): string {
  const got = gloss.trim();
  if (!got || interfaceLanguage === targetLanguage || norm(got) === norm(source)) return "";
  const target = learningLanguageScript(targetLanguage);
  const ui = learningLanguageScript(interfaceLanguage);
  if (target !== ui) {
    const chunks = targetSpans(source, targetLanguage, interfaceLanguage).map((span) => norm(source.slice(span.start, span.end)));
    if (chunks.some((chunk) => chunk.length >= 6 && norm(got).includes(chunk))) return "";
    if (stillTarget(got, target, ui)) return "";
  }
  return got;
}
