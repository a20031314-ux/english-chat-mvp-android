import { readLedger, studiedInLedger } from "../curriculum/logLedger.ts";
import { SUPPORTED_LEARNING_LANGUAGES } from "../learningLanguages.ts";
import { readPlace as readReading } from "../reading/reading.ts";
import { readPlace as readScenes } from "../scenes/scenes.ts";
import { noteAllStudied } from "../studied.ts";
import { lastSolved, readSolved } from "./items.ts";
import { readMarks } from "./marks.ts";
import { loadAttempts, studiedIn } from "./opic/store.ts";
import { readWordStates } from "./words.ts";

/** 장부는 로그아웃해도 이 폰에 남는다 — 한 번만 가져와 다른 계정에 섞이지 않게. */
const LEDGER_DONE = "studiedLedger.v1";

/**
 * 전부터 남은 기록에서 학습한 것과 때를 가져온다 — 앱을 열 때와 계정에서 기록을 받은 뒤. 여러 번 해도 같다.
 * 본 영상과 읽은 글은 계정과 맞추는 표시에 남은 때를 쓰고, 그것도 없으면 때를 모르는 것(0)으로.
 */
export async function bringStudied(): Promise<void> {
  const marks = readMarks().rows;
  const timeOf = (key: string) => ((marks[key] ?? 0) > 1 ? marks[key]! : 0);
  noteAllStudied([
    ...(["toeic", "toefl"] as const).flatMap((exam) => lastSolved(readSolved(exam)).map(({ id, at }) => ({ kind: "item" as const, id: `${exam}:${id}`, at }))),
    ...(["toeic", "toefl"] as const).flatMap((exam) => Object.entries(readWordStates(exam)).map(([id, state]) => ({ kind: "word" as const, id, at: state[2] }))),
    ...readScenes().seen.map((id) => ({ kind: "clip" as const, id, at: timeOf(`v:${id}`) })),
    ...readReading().done.map((id) => ({ kind: "read" as const, id, at: timeOf(`r:${id}`) })),
    ...(await loadAttempts()).flatMap(studiedIn),
  ]);
  try {
    if (globalThis.localStorage?.getItem(LEDGER_DONE)) return;
    noteAllStudied(SUPPORTED_LEARNING_LANGUAGES.flatMap(({ code }) => studiedInLedger(code, readLedger(code))));
    globalThis.localStorage?.setItem(LEDGER_DONE, "1");
  } catch {
    // 저장이 막힌 폰에는 가져올 것도 없다.
  }
}
