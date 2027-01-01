"use client";

import { useEffect, useState } from "react";
import { noteStudied, onStudied, studiedItems, studiedOn, type Studied, type StudiedKind } from "../studied.ts";
import { useStudied } from "../useStudied.ts";
import { grammarOfPoint } from "./grammarBook/en.ts";
import { noteLedger } from "./logLedger.ts";

/**
 * 사전에서 한 번 학습한 것(사용자 2027-01-01 "한번 학습한것들은 다 표시해줘") — 그 카드를 열어 봤거나, 그것을 묻는 문제를 풀었으면 들어간다.
 * 저장은 lib/studied.ts 하나. 푼 시험 문제는 그 문제의 주석과 항목이 가리키는 카드로 여기서 옮겨 읽는다. 목록을 훑은 것은 학습이 아니다.
 * 열쇠는 w|단어·표현 · e|표현 · g|문법 · f|문장구조.
 */
const KIND: Record<string, StudiedKind> = { w: "word", e: "expression", g: "grammar", f: "frame" };

/** 카드를 열었다 — 찾아본 것으로 장부에, 학습한 것으로 studied에. */
export function noteOpened(language: string, key: string): void {
  noteLedger(language, [{ k: key, src: "dict", r: "look" }]);
  const kind = KIND[key[0]!];
  if (kind) noteStudied(kind, key.slice(2), language);
}

type Solved = ReadonlyMap<string, Studied>;
const NONE: Solved = new Map();
const later = (a: Studied | null | undefined, b: Studied | null | undefined) => (a && b ? (a.last >= b.last ? a : b) : (a ?? b ?? null));

/** 푼 토익·토플 문제가 물은 카드와 그 문제를 마지막으로 푼 때. */
export async function solvedCards(): Promise<Solved> {
  const items = new Map(studiedItems().filter((one) => one.kind === "item").map((one) => [one.id, one]));
  if (!items.size) return NONE;
  const { itemsOf } = await import("../exam/items.ts");
  const out = new Map<string, Studied>();
  for (const exam of ["toeic", "toefl"] as const) {
    for (const item of itemsOf(exam)) {
      const when = items.get(`${exam}:${item.id}`);
      if (!when) continue;
      for (const key of [...(item.notes ?? []).map((note) => note.key), item.point && grammarOfPoint(item.point)]) if (key) out.set(key, later(out.get(key), when)!);
    }
  }
  return out;
}

/** 그 카드를 마지막으로 학습한 때. 학습한 적이 없으면 null. 표현은 사전에 카드가 생기기 전 열쇠(e|)로 연 것도 본다. */
export function learnedOn(language: string, key: string, solved: Solved = NONE): Studied | null {
  const id = key.slice(2);
  const opened = studiedOn(KIND[key[0]!]!, id, language);
  return later(later(opened, key.startsWith("w|") ? studiedOn("expression", id, language) : null), language === "en" ? solved.get(key) : null);
}

/** 카드를 열거나 문제를 풀 때마다 다시 그린다. */
export function useLearned(language: string): (key: string) => Studied | null {
  useStudied();
  const [solved, setSolved] = useState(NONE);
  useEffect(() => {
    let live = true;
    const read = () => void (language === "en" && solvedCards().then((next) => live && setSolved(next)));
    read();
    const stop = onStudied(read);
    return () => {
      live = false;
      stop();
    };
  }, [language]);
  return (key) => learnedOn(language, key, solved);
}
