/**
 * 튜터 화면이 읽는 "이 튜터 몫" — 숙제(그 튜터와의 통화가 낸 것)와 마지막 메모. 숫자는 Logbank가 원본이라 다시 세지 않는다(사용자 2026-11-09).
 * 튜터가 기억하는 삶(tutorLife.v1)은 화면에 띄우지 않는다. 이 폰 저장(callHomework.v1 · callNotes.v1)에서 읽기만 한다.
 * tutorId는 만든 튜터만 있고, 기본 튜터는 없음(undefined) — 튜터가 둘이던 때의 통화도 기본 튜터 것.
 */
import type { CallNote } from "./callNotes.ts";
import type { Homework } from "./replay.ts";

/** 숙제가 이 튜터 것인지. 통화 기록이 지워졌으면 없음. */
export function homeworkOf(homework: Homework | null, notes: readonly CallNote[], callIds: readonly string[], tutorId: string | undefined): Homework | null {
  if (!homework || !callIds.includes(homework.callId)) return null;
  return notes.find((note) => note.id === homework.callId)?.tutorId === tutorId ? homework : null;
}

/** 이 튜터가 남긴 마지막 메모(앱 언어). */
export function lastMemoOf(notes: readonly CallNote[], tutorId: string | undefined): CallNote | null {
  return notes.reduce<CallNote | null>((best, note) => (note.summary?.trim() && note.tutorId === tutorId && (!best || note.at > best.at) ? note : best), null);
}
