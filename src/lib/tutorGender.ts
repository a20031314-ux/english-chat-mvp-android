/**
 * 지금 화면의 튜터가 여자인지 남자인지 — 언어마다 기본 튜터 한 사람(사용자 2026-12-31 "기본 튜터는 하나로 통일").
 * 채팅(이름·답의 말투)과 목소리를 따로 정하지 않은 모든 듣기가 읽는다. 다른 튜터는 만든 튜터(lib/tutors/myTutors.ts).
 * 예전에 다른 튜터와 하던 채팅을 다시 열면 그동안만 그 사람이다(이번 실행에만, 저장하지 않음).
 */
import { useSyncExternalStore } from "react";
import { defaultTutorGender, isTutorGender, type TutorGender } from "./chatPartner";
import { getLearningLanguage } from "./learningLanguages";

const listeners = new Set<() => void>();
const openedNow: Record<string, TutorGender> = {};

export function readTutorGender(language: string | null | undefined): TutorGender {
  const code = getLearningLanguage(language).code;
  return openedNow[code] ?? defaultTutorGender(code);
}

export function writeTutorGender(language: string | null | undefined, gender: TutorGender): void {
  openedNow[getLearningLanguage(language).code] = gender;
  for (const listener of listeners) listener();
}

/** 튜터를 고르던 때의 값 — 누구와 했는지 적히지 않은 옛 채팅의 주인. */
export function pastTutorGender(language: string | null | undefined): TutorGender {
  const code = getLearningLanguage(language).code;
  try {
    const stored = (JSON.parse(globalThis.localStorage?.getItem("tutorGender.v1") ?? "{}") as Record<string, unknown> | null)?.[code];
    if (isTutorGender(stored)) return stored;
  } catch {
    // 읽지 못하면 그때의 기본.
  }
  return code === "en" ? "m" : defaultTutorGender(code);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTutorGender(language: string | null | undefined): TutorGender {
  return useSyncExternalStore(
    subscribe,
    () => readTutorGender(language),
    () => defaultTutorGender(language),
  );
}
