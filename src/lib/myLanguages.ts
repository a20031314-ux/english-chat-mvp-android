/**
 * 내가 배우는 언어 목록(여러 개, 사용자 2026-11-02 "학습언어가 복수선택이 안돼").
 * 처음 설치에서 여러 개 고르고, 상단 국기 → 언어 설정에서 더하고 빼고, 그중 하나를 지금 배우는 언어로 누른다.
 * 지금 배우는 언어는 예전처럼 `appTargetLanguage` 하나 — 학습 기록은 원래 언어마다 따로라 목록은 고르기 화면에만 쓴다.
 * 이 폰에만(localStorage), 서버에는 없음.
 */
import { DEFAULT_LEARNING_LANGUAGE_CODE, isLearningLanguageCode, SUPPORTED_LEARNING_LANGUAGES, type LearningLanguageCode } from "./learningLanguages.ts";
import { otherLanguagesOpen } from "./otherLanguages.ts";

export const MY_LANGUAGES_KEY = "appLearningLanguages";

/** 저장된 목록 + 지금 언어(빠져 있으면 맨 앞에). 깨진 값·중복은 버린다. */
export function parseMyLanguages(raw: string | null, current: LearningLanguageCode): LearningLanguageCode[] {
  let list: unknown = [];
  try {
    list = raw ? JSON.parse(raw) : [];
  } catch {
    list = [];
  }
  const codes = (Array.isArray(list) ? list : []).filter(isLearningLanguageCode);
  const unique = [...new Set(codes)];
  return unique.includes(current) ? unique : [current, ...unique];
}

/** 언어마다 따로 남는 학습 기록의 열쇠(이 폰) — 하나라도 있으면 그 언어를 배우던 사람. */
const RECORD_KEY = /^(?:logbank|quizCircle|quizDays|dayLog|callDays|callNotes|qbank|fixedLines)\.v\d+\.([a-z]{2})$/;

/**
 * 고를 수 있는 배울 언어. 다른 언어를 숨긴 동안(lib/otherLanguages.ts)은 영어 + 이미 배우던 언어만 —
 * 내 목록·지금 언어, 이 폰의 학습 기록, 계정 프로필의 배우는 언어(폰을 바꾼 사람)에서 찾는다.
 */
export function offeredLanguages(
  mine: readonly LearningLanguageCode[],
  recordKeys: readonly string[] = [],
  accountLearns: readonly string[] = [],
  allOpen: boolean = otherLanguagesOpen(),
): LearningLanguageCode[] {
  const all = SUPPORTED_LEARNING_LANGUAGES.map((language) => language.code);
  if (allOpen) return all;
  const kept = new Set<string>([DEFAULT_LEARNING_LANGUAGE_CODE, ...mine, ...accountLearns]);
  for (const key of recordKeys) {
    const code = RECORD_KEY.exec(key)?.[1];
    if (code) kept.add(code);
  }
  return all.filter((code) => kept.has(code));
}

/** 이 폰 저장소의 열쇠 이름들(offeredLanguages에 넘긴다). */
export function storedKeys(): string[] {
  try {
    return Object.keys(window.localStorage);
  } catch {
    return [];
  }
}

/** 목록에서 하나를 더하거나 뺀다. 지금 언어는 빼지 않는다(마지막 하나도). */
export function toggleMyLanguage(
  list: readonly LearningLanguageCode[],
  code: LearningLanguageCode,
  current: LearningLanguageCode,
): LearningLanguageCode[] {
  if (!list.includes(code)) return [...list, code];
  if (code === current || list.length <= 1) return [...list];
  return list.filter((item) => item !== code);
}

export function readMyLanguages(current: LearningLanguageCode): LearningLanguageCode[] {
  try {
    return parseMyLanguages(window.localStorage.getItem(MY_LANGUAGES_KEY), current);
  } catch {
    return [current];
  }
}

const CHANGED = "my-languages-changed";

export function saveMyLanguages(list: readonly LearningLanguageCode[]): void {
  try {
    window.localStorage.setItem(MY_LANGUAGES_KEY, JSON.stringify(list));
  } catch {
    // 저장 못 해도 이번 실행 동안은 화면 상태로
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** 상단바 국기 줄이 목록 바뀜을 듣는다(useSyncExternalStore). 저장된 원문을 그대로 돌려 값이 안정적이다. */
export function subscribeMyLanguages(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function myLanguagesRaw(): string | null {
  try {
    return window.localStorage.getItem(MY_LANGUAGES_KEY);
  } catch {
    return null;
  }
}
