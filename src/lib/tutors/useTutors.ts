"use client";

import { useMemo, useSyncExternalStore } from "react";
import { loadTutors, subscribeTutors, tutorsFor, type MyTutor } from "./myTutors.ts";

const NONE: readonly MyTutor[] = [];

/** 이 언어의 튜터 — 기본 튜터 하나와 만든 튜터들. 저장·삭제·계정 동기화 때마다 다시 읽는다. */
export function useTutors(lang: string): MyTutor[] {
  const all = useSyncExternalStore(subscribeTutors, loadTutors, () => NONE);
  return useMemo(() => tutorsFor(all, lang), [all, lang]);
}
