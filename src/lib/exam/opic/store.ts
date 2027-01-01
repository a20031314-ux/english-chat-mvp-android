import { notesNow, type AgainNotes, type AnswerNotes, type Heard, type Report } from "./analysis.ts";
import type { Level, Question } from "./question.ts";
import type { DrillPick } from "./drill.ts";
import type { Relevel } from "./mock.ts";
import type { Recording } from "./recorder.ts";
import { markRecords } from "../marks.ts";
import { noteAllStudied } from "../../studied.ts";

/**
 * 오픽 기록 — 이 폰에(IndexedDB), 로그인했으면 답의 글과 분석은 계정에도(../sync.ts). 녹음은 받아쓸 때만 서버로 가고 이 폰에만 남는다.
 * 모의고사와 연습을 따로 세어, 짧은 연습을 여러 번 해도 모의고사 결과가 밀려나지 않는다(녹음 하나 약 0.5MB, 모의고사 하나 약 6~10MB).
 */

/** 답이 막힌 까닭 — 못 알아들음 · 할 말이 없음 · 영어가 안 나옴. */
export type Stuck = "heard" | "idea" | "words";
export type Answer = {
  question: Question;
  recording: Recording | null;
  heard: Heard | null;
  notes: AnswerNotes | null;
  stuck?: Stuck;
  /** 이 문항까지 왔나 — 답이 없는데 왔으면 넘긴 것, 못 왔으면 시간이 끝난 것. */
  reached?: true;
  /** 다시 말하기 — 마지막 한 번. */
  again?: { recording: Recording | null; heard: Heard; notes: AgainNotes | null };
};
export type Attempt = {
  id: string;
  at: number;
  level: Level;
  answers: Answer[];
  report: Report | null;
  /** 40분 모의고사에만 — 설문에서 고른 것(정해진 회차면 비어 있고 set이 회차)과 7번 뒤 다시 고른 난이도. */
  mock?: { survey: string[]; set?: number; relevel: Relevel };
  /** 연습에만 — 고른 것. count가 1이면 한 문제씩 푸는 연습. */
  drill?: DrillPick;
};

const DB = "opicExam";
const STORE = "attempts";
/** 녹음까지 · 글과 분석까지 남기는 수. */
export const KEEP = { mock: { audio: 3, all: 40 }, drill: { audio: 5, all: 50 } } as const;

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const request = indexedDB.open(DB, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const current = (attempt: Attempt): Attempt => ({
  ...attempt,
  answers: attempt.answers.map((answer, at) => (answer.notes ? { ...answer, notes: notesNow(answer.notes, (attempt.report?.answers[at] as { missing?: string[] } | undefined)?.missing) } : answer)),
});

/** 분석이 끝났나 — 등급은 모의고사에만 있다. */
export const analyzed = (attempt: Attempt): boolean => attempt.answers.every((answer) => answer.notes) && Boolean(attempt.report || !attempt.mock);

/** 새것부터. 저장소가 막혀 있으면 빈 목록. */
export async function loadAttempts(): Promise<Attempt[]> {
  const db = await open();
  if (!db) return [];
  return new Promise((resolve) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => resolve(((request.result as Attempt[]) ?? []).map(current).sort((a, b) => b.at - a.at));
    request.onerror = () => resolve([]);
  });
}

function withoutAudio(attempt: Attempt): Attempt {
  return {
    ...attempt,
    answers: attempt.answers.map((answer) => ({ ...answer, recording: null, ...(answer.again ? { again: { ...answer.again, recording: null } } : {}) })),
  };
}

/** 저장한 뒤 남길 것 — 오래된 녹음은 비우고, 수를 넘으면 지운다(순수 함수, 새것부터 정렬된 목록). */
export function trimmed(attempts: readonly Attempt[]): { put: Attempt[]; remove: string[] } {
  const groups = [
    { list: attempts.filter((one) => one.mock), ...KEEP.mock },
    { list: attempts.filter((one) => !one.mock), ...KEEP.drill },
  ];
  return {
    put: groups.flatMap(({ list, audio, all }) =>
      list
        .slice(audio, all)
        // 아직 받아쓰지 못한 답이 있으면 녹음이 전부라 남긴다.
        .filter((attempt) => attempt.answers.every((answer) => answer.heard || !answer.recording) && attempt.answers.some((answer) => answer.recording || answer.again?.recording))
        .map(withoutAudio),
    ),
    remove: groups.flatMap(({ list, all }) => list.slice(all).map((attempt) => attempt.id)),
  };
}

/** 한 번에 쓰고 지운다. */
async function change(put: readonly Attempt[], remove: readonly string[]): Promise<void> {
  if (!put.length && !remove.length) return;
  const db = await open();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
    const store = tx.objectStore(STORE);
    for (const one of put) store.put(one);
    for (const id of remove) store.delete(id);
  });
}

async function trim(): Promise<string[]> {
  const { put, remove } = trimmed(await loadAttempts());
  await change(put, remove);
  return remove;
}

const keyOf = (id: string) => `a:${id}`;

/** 답한 문항과 끝낸 회차 — 지난 기록에서도 같은 꼴로 가져온다(../studiedBefore.ts). */
export const studiedIn = (attempt: Attempt) => [
  ...attempt.answers.filter((answer) => answer.heard || answer.recording).map((answer) => ({ kind: "item" as const, id: `opic:${answer.question.id}`, at: attempt.at })),
  ...(attempt.mock?.set ? [{ kind: "mock" as const, id: `opic:${attempt.mock.set}`, at: attempt.at }] : []),
];

export async function saveAttempt(attempt: Attempt): Promise<void> {
  noteAllStudied(studiedIn(attempt));
  await change([attempt], []);
  markRecords([keyOf(attempt.id)], (await trim()).map(keyOf));
}

export async function removeAttempt(id: string): Promise<void> {
  await change([], [id]);
  markRecords([], [keyOf(id)]);
}

/** 계정에 넣을 꼴 — 녹음은 빼고. 말한 답을 아직 글로 옮기지 못했거나 답이 하나도 없으면 넣지 않는다. */
export function forAccount(attempt: Attempt): Attempt | null {
  const ready = attempt.answers.every((answer) => answer.heard || !answer.recording) && attempt.answers.some((answer) => answer.heard);
  return ready ? withoutAudio(attempt) : null;
}

/** 계정에서 받은 결과에 이 폰의 녹음을 잇는다 — 같은 답일 때만. */
export function withAudioOf(theirs: Attempt, mine: Attempt | undefined): Attempt {
  if (!mine) return theirs;
  const same = (a: Heard | null | undefined, b: Heard | null | undefined) => Boolean(a && b && a.text === b.text);
  return {
    ...theirs,
    answers: theirs.answers.map((answer, at) => {
      const old = mine.answers[at];
      return {
        ...answer,
        recording: same(answer.heard, old?.heard) ? old!.recording : null,
        ...(answer.again ? { again: { ...answer.again, recording: same(answer.again.heard, old?.again?.heard) ? old!.again!.recording : null } } : {}),
      };
    }),
  };
}

const isAttempt = (value: unknown): value is Attempt => {
  const one = value as Attempt | null;
  return Boolean(one && typeof one.id === "string" && typeof one.at === "number" && Array.isArray(one.answers) && one.answers.length && one.answers.every((answer) => typeof answer?.question?.id === "string" && typeof answer.question.text === "string"));
};

export async function mergeAttempts(values: readonly unknown[], gone: readonly string[]): Promise<void> {
  const theirs = values.filter(isAttempt);
  if (!theirs.length && !gone.length) return;
  const mine = new Map((await loadAttempts()).map((one) => [one.id, one]));
  await change(theirs.map((one) => withAudioOf(one, mine.get(one.id))), gone);
  markRecords([], (await trim()).map(keyOf));
}

export async function clearAttempts(): Promise<void> {
  const db = await open();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
    tx.objectStore(STORE).clear();
  });
}
