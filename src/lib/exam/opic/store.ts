import type { AgainNotes, AnswerNotes, Heard, Report } from "./analysis.ts";
import type { Level, Question } from "./diagnosis.ts";
import type { DrillPick } from "./drill.ts";
import type { Relevel } from "./mock.ts";
import type { Recording } from "./recorder.ts";

/**
 * 오픽 진단 기록 — 이 폰에만(IndexedDB). 녹음은 받아쓸 때만 서버로 가고, 녹음·답·분석 어느 것도 서버에 남기지 않는다.
 * 녹음은 최근 셋만(진단 하나 약 2~3MB, 모의고사 하나 약 6~10MB), 글과 분석은 최근 스무 번.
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
  /** 40분 모의고사에만 — 설문에서 고른 것과 7번 뒤 다시 고른 난이도. mock도 drill도 없으면 짧은 진단. */
  mock?: { survey: string[]; relevel: Relevel };
  /** 골라 연습에만 — 고른 것. */
  drill?: DrillPick;
};

const DB = "opicExam";
const STORE = "attempts";
export const KEEP_AUDIO = 3;
export const KEEP_ATTEMPTS = 20;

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

/** 새것부터. 저장소가 막혀 있으면 빈 목록. */
export async function loadAttempts(): Promise<Attempt[]> {
  const db = await open();
  if (!db) return [];
  return new Promise((resolve) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => resolve(((request.result as Attempt[]) ?? []).sort((a, b) => b.at - a.at));
    request.onerror = () => resolve([]);
  });
}

function withoutAudio(attempt: Attempt): Attempt {
  return {
    ...attempt,
    answers: attempt.answers.map((answer) => ({ ...answer, recording: null, ...(answer.again ? { again: { ...answer.again, recording: null } } : {}) })),
  };
}

/** 저장한 뒤 남길 것 — 오래된 녹음은 비우고 스무 번을 넘으면 지운다(순수 함수, 새것부터 정렬된 목록). */
export function trimmed(attempts: readonly Attempt[]): { put: Attempt[]; remove: string[] } {
  const put = attempts
    .slice(KEEP_AUDIO, KEEP_ATTEMPTS)
    // 아직 받아쓰지 못한 답이 있으면 녹음이 전부라 남긴다.
    .filter((attempt) => attempt.answers.every((answer) => answer.heard || !answer.recording) && attempt.answers.some((answer) => answer.recording || answer.again?.recording))
    .map(withoutAudio);
  return { put, remove: attempts.slice(KEEP_ATTEMPTS).map((attempt) => attempt.id) };
}

export async function saveAttempt(attempt: Attempt): Promise<void> {
  const db = await open();
  if (!db) return;
  const write = (work: (store: IDBObjectStore) => void) =>
    new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
      work(tx.objectStore(STORE));
    });
  await write((store) => store.put(attempt));
  const { put, remove } = trimmed(await loadAttempts());
  if (put.length || remove.length) {
    await write((store) => {
      for (const old of put) store.put(old);
      for (const id of remove) store.delete(id);
    });
  }
}

export async function removeAttempt(id: string): Promise<void> {
  const db = await open();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.objectStore(STORE).delete(id);
  });
}
