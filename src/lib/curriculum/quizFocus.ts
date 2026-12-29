import { sendAppIntent } from "../appIntents.ts";

/**
 * 다른 화면 → 홈의 퀴즈 화면(기록 탭 "부족한 것" 칩·넘겨 보기 끝). 열쇠를 맡기고 홈 탭으로 가면, 홈이 퀴즈를 열고 맡긴 열쇠부터 낸다.
 */
export const QUIZ_FOCUS_EVENT = "lb-quiz-focus";
export type QuizFocus = { language: string; keys: string[]; serial: number };

let pending: QuizFocus | null = null;
let serial = 0;

export function focusQuiz(language: string, keys: readonly string[]): void {
  serial += 1;
  pending = { language, keys: [...keys], serial };
  sendAppIntent("openTab", { tab: "map" });
  try {
    globalThis.dispatchEvent?.(new CustomEvent(QUIZ_FOCUS_EVENT, { detail: pending }));
  } catch {
    // 신호를 못 보내도 홈이 그려질 때 peekQuizFocus로.
  }
}

/** 맡긴 열쇠가 있는지만 본다(가져가지 않음) — 홈이 그려질 때 퀴즈 화면을 바로 열지. */
export function peekQuizFocus(language: string): boolean {
  return pending?.language === language;
}

/** 맡긴 열쇠를 한 번 가져간다(그 학습 언어 것만). */
export function takeQuizFocus(language: string): QuizFocus | null {
  if (!pending || pending.language !== language) return null;
  const taken = pending;
  pending = null;
  return taken;
}
