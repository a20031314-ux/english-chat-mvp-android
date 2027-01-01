/**
 * 튜터 화면이 읽는 "이 튜터 몫" — 마지막 메모. 튜터가 기억하는 삶(tutorLife.v1)은 화면에 띄우지 않는다. 이 폰 저장(callNotes.v1)에서 읽기만 한다.
 * tutorId는 만든 튜터만 있고, 기본 튜터는 없음(undefined) — 튜터가 둘이던 때의 통화도 기본 튜터 것.
 */
import type { CallNote } from "./callNotes.ts";

/** 이 튜터가 남긴 마지막 메모(앱 언어). */
export function lastMemoOf(notes: readonly CallNote[], tutorId: string | undefined): CallNote | null {
  return notes.reduce<CallNote | null>((best, note) => (note.summary?.trim() && note.tutorId === tutorId && (!best || note.at > best.at) ? note : best), null);
}
