import { sendAppIntent } from "../appIntents.ts";

/**
 * 사전의 글자·소리 칸 열기 — 홈 오늘의 학습(글자부터)·통화 끝 숙제가 부른다. 기록 탭으로 가고, 그 탭은 사전을, 사전은 글자 칸을 연다.
 */
export const LETTERS_OPEN_EVENT = "lb-letters-open";

let pending: { language: string; at: number } | null = null;

export function openLettersBank(language: string): void {
  pending = { language, at: Date.now() };
  sendAppIntent("openTab", { tab: "log" });
  try {
    globalThis.dispatchEvent?.(new CustomEvent(LETTERS_OPEN_EVENT, { detail: { language } }));
  } catch {
    // 신호를 못 보내도 사전이 그려질 때 takeLettersOpen으로.
  }
}

/** 맡긴 열기를 한 번 가져간다(그 학습 언어 것만, 1분 안). */
export function takeLettersOpen(language: string): boolean {
  if (!pending || pending.language !== language || Date.now() - pending.at > 60_000) return false;
  pending = null;
  return true;
}

/** 맡긴 열기가 있는지만 본다(가져가지 않음) — 기록 탭이 처음 그려질 때 사전으로 시작할지. */
export function peekLettersOpen(language: string): boolean {
  return Boolean(pending && pending.language === language && Date.now() - pending.at <= 60_000);
}
