import { apiUrl } from "../apiBase.ts";
import { readAuthToken, readCachedAccount } from "../account/session.ts";
import { clearSolved, lastSolved, mergeSolved, readSolved, type ItemExam } from "./items.ts";
import { markRecords, onExamRecords, readMarks, tellExamRecords, writeMarks } from "./marks.ts";
import { clearScripts, loadScripts, mergeScripts } from "./opic/scripts.ts";
import { clearAttempts, forAccount, loadAttempts, mergeAttempts } from "./opic/store.ts";
import { clearScenes, mergePlace, placeRows } from "../scenes/scenes.ts";
import { clearReading, mergeReading, readingRows } from "../reading/reading.ts";
import { clearStudied, mergeStudied, studiedRows } from "../studied.ts";
import { callRows, clearCalls, mergeCalls } from "../roleplay/callStore.ts";
import { clearVocabulary, mergeVocabulary, vocabularyRows } from "../vocabulary.ts";
import { clearTutors, loadTutors, mergeTutors } from "../tutors/myTutors.ts";
import { clearProgress, mergeProgress, readProgress } from "./mastery.ts";
import { clearWords, mergeWords, wordRows } from "./words.ts";
import { bringStudied } from "./studiedBefore.ts";
import { isStudiedKey, RECORD_LIMITS, type RecordIndex, type RecordRow, type RecordsAnswer, type RecordsRequest } from "./records.ts";

/**
 * 로그인했으면 이 폰의 기록을 계정과 맞춘다 — 토익·토플에서 푼 문제와 목표 범위에서 익힌 정도와 단어, 오픽 결과(말한 답의 글과 분석), 내 스크립트, 영상 회화에서 본 영상, 읽기에서 읽던 자리와 읽은 글, 저장한 단어, 내 튜터, 통화 기록의 글, 한 번 학습한 것과 때.
 * 녹음은 보내지 않는다. 로그인하지 않으면 아무것도 보내지 않는다.
 */
const EXAMS: readonly ItemExam[] = ["toeic", "toefl"];

/** 단어 여럿이 든 줄 — 나중 것이 통째로 이기면 다른 기기에서 익힌 단어가 사라지므로, 보내기 전에 서버 것을 먼저 받아 합친다. */
const isBundle = (key: string) => key.startsWith("k:");

/** 이 폰에 있는 줄 전부 — 열쇠마다 바뀐 때와 보낼 값. */
async function localRows(): Promise<Map<string, RecordRow>> {
  const { rows: marks } = readMarks();
  const rows = new Map<string, RecordRow>();
  const add = (key: string, at: number, value: unknown) => rows.set(key, { key, at, value });
  for (const exam of EXAMS) for (const one of lastSolved(readSolved(exam))) add(`q:${exam}:${one.id}`, one.at, one);
  for (const exam of EXAMS) for (const one of readProgress(exam).values()) add(`p:${exam}:${one.id}`, one.at, one);
  const markOf = (key: string, at: number) => ((marks[key] ?? 0) > 0 ? marks[key]! : at);
  for (const exam of EXAMS) for (const [key, value, at] of wordRows(exam)) add(key, markOf(key, at), value);
  for (const one of loadScripts()) add(`s:${one.id}`, markOf(`s:${one.id}`, one.at), one);
  for (const one of await loadAttempts()) {
    const value = forAccount(one);
    if (value) add(`a:${one.id}`, markOf(`a:${one.id}`, one.at), value);
  }
  // 때를 스스로 갖지 않는 것 — 표시가 생기기 전에 남긴 것은 가장 오래된 것으로.
  for (const [key, value] of [...placeRows(), ...readingRows()]) add(key, markOf(key, 1), value);
  for (const [key, one] of vocabularyRows()) add(key, markOf(key, one.createdAt), one);
  for (const one of loadTutors()) add(`t:${one.id}`, markOf(`t:${one.id}`, one.at), one);
  for (const [key, at, value] of callRows()) add(key, at, value);
  for (const [key, at, value] of studiedRows()) add(key, markOf(key, at), value);
  return rows;
}

async function apply(all: readonly RecordRow[]): Promise<void> {
  // 받는 사이 이 폰에서 다시 고친 줄은 덮지 않는다.
  const held = await localRows();
  const before = readMarks().rows;
  // 표시만 있고 기록이 없는 줄은 그 종류를 모르던 옛 화면이 받은 것 — 다시 받는다.
  const mineAt = (key: string) => ((before[key] ?? 0) > 0 && !held.has(key) ? 0 : Math.abs(before[key] ?? 0));
  // 단어 묶음은 이 폰 것이 나중이어도 단어마다 합친다.
  const give = all.filter((row) => isBundle(row.key) || mineAt(row.key) < Math.abs(row.at));
  const alive = give.filter((row) => row.at > 0);
  const gone = give.filter((row) => row.at < 0).map((row) => row.key);
  // 표시를 먼저 — 받은 것이 자리가 모자라 바로 정리되면 그 지움 표시가 남아야 한다.
  const marks = readMarks();
  for (const row of alive) {
    if (isBundle(row.key)) marks.seen = { ...marks.seen, [row.key]: row.at };
    if (!/^[qpc]:/.test(row.key)) marks.rows[row.key] = Math.max(row.at, isBundle(row.key) ? marks.rows[row.key] ?? 0 : 0);
  }
  for (const key of gone) delete marks.rows[key];
  writeMarks(marks);
  const values = (prefix: string) => alive.filter((row) => row.key.startsWith(prefix)).map((row) => row.value);
  const ids = (prefix: string) => gone.filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length));
  for (const exam of EXAMS) {
    const prefix = `q:${exam}:`;
    mergeSolved(exam, values(prefix), new Map(give.filter((row) => row.at < 0 && row.key.startsWith(prefix)).map((row) => [row.key.slice(prefix.length), -row.at])));
    mergeProgress(exam, values(`p:${exam}:`));
    mergeWords(exam, alive.map((row) => [row.key, row.value]));
  }
  mergeScripts(values("s:"), ids("s:"));
  await mergeAttempts(values("a:"), ids("a:"));
  mergePlace(alive.filter((row) => row.key.startsWith("v:")).map((row) => [row.key, row.value]));
  mergeReading(alive.filter((row) => row.key.startsWith("r:")).map((row) => [row.key, row.value]));
  mergeTutors(values("t:"), ids("t:"));
  mergeCalls(values("c:"), ids("c:"));
  mergeVocabulary(values("w:"), gone.filter((key) => key.startsWith("w:")));
  // 두 벌을 합친 뒤 이 폰에만 있던 것이 있으면 합친 것을 다시 보낸다.
  markRecords(mergeStudied(alive.filter((row) => isStudiedKey(row.key)).map((row) => [row.key, row.value])));
  // 학습한 때를 모르던 옛 앱이 보낸 기록에서도.
  await bringStudied();
}

/** 계정과 맞추는 이 폰의 기록을 모두 지운다(녹음까지) — 로그아웃·계정 삭제·다른 계정으로 로그인. */
export async function clearExamRecords(): Promise<void> {
  for (const exam of EXAMS) {
    clearSolved(exam);
    clearProgress(exam);
    clearWords(exam);
  }
  clearScripts();
  await clearAttempts();
  clearScenes();
  clearReading();
  clearVocabulary();
  clearTutors();
  clearCalls();
  clearStudied();
  writeMarks({ owner: null, rows: {} });
}

/** done = 다 맞춤, signedOut = 로그인하지 않았거나 계정이 없음, failed = 못 닿음. */
export type SyncResult = "done" | "signedOut" | "failed";

async function run(headers: () => Record<string, string>): Promise<SyncResult> {
  const account = readCachedAccount()?.id;
  if (!account || !readAuthToken()) return "signedOut";
  const owner = readMarks().owner;
  if (owner !== account) {
    // 다른 계정 것이 남아 있으면 섞지 않는다. 주인이 없는 것(로그인 전 기록)은 이 계정으로.
    if (owner) {
      await clearExamRecords();
      tellExamRecords("synced");
    }
    writeMarks({ ...readMarks(), owner: account });
  }
  /** 보냈거나 받았는데도 다시 나오는 줄 — 서버나 이 앱이 받지 못하는 것이라 건너뛴다. */
  const sent = new Set<string>();
  const given: RecordIndex = {};
  let rows: RecordRow[] = [];
  let changed = false;
  try {
    for (let round = 0; round < 60; round += 1) {
      const local = await localRows();
      const removed = Object.entries(readMarks().rows).filter(([key, at]) => at < 0 && !local.has(key));
      const have: RecordIndex = { ...given, ...Object.fromEntries(removed), ...Object.fromEntries([...local].map(([key, row]) => [key, row.at])) };
      // 첫 바퀴에는 단어 묶음을 마지막으로 본 때로 물어, 그 뒤 다른 기기가 바꾼 것을 먼저 받는다.
      const bundles = round ? [] : [...local.keys()].filter(isBundle);
      const { seen = {} } = readMarks();
      for (const key of bundles) have[key] = seen[key] ?? 0;
      const response = await fetch(apiUrl("/api/exam/records"), {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers() },
        body: JSON.stringify({ account, have, rows } satisfies RecordsRequest),
      });
      if (response.status === 401) return "signedOut";
      if (!response.ok) return "failed";
      const answer = (await response.json()) as RecordsAnswer;
      if (readCachedAccount()?.id !== account || readMarks().owner !== account) return "failed";
      if (removed.length) {
        // 서버가 지웠으니 표시도 지운다. 그 사이 새로 바뀐 것은 둔다.
        const marks = readMarks();
        for (const [key, at] of removed) if (marks.rows[key] === at) delete marks.rows[key];
        writeMarks(marks);
      }
      if (answer.give.length) {
        for (const row of answer.give) given[row.key] = row.at;
        await apply(answer.give);
        changed = true;
      }
      rows = [];
      let size = 0;
      for (const key of answer.want) {
        const row = local.get(key);
        if (!row || sent.has(key)) continue;
        const length = JSON.stringify(row).length;
        if (rows.length && size + length > RECORD_LIMITS.batch) break;
        sent.add(key);
        if (length > RECORD_LIMITS.row) continue;
        rows.push(row);
        size += length;
      }
      const sending = rows.filter((row) => isBundle(row.key));
      if (sending.length) {
        const marks = readMarks();
        writeMarks({ ...marks, seen: { ...marks.seen, ...Object.fromEntries(sending.map((row) => [row.key, row.at])) } });
      }
      if (!rows.length && !answer.more && !bundles.length) return "done";
    }
    return "failed";
  } catch {
    return "failed";
  } finally {
    if (changed) tellExamRecords("synced");
  }
}

let running: Promise<SyncResult> | null = null;
export function syncExamRecords(headers: () => Record<string, string>): Promise<SyncResult> {
  running ??= run(headers).finally(() => {
    running = null;
  });
  return running;
}

/** 도는 것이 끝난 뒤 한 번 더 — 방금 바꾼 것까지 계정에 들어갔는지 알아야 할 때(로그아웃). */
export async function flushExamRecords(headers: () => Record<string, string>): Promise<SyncResult> {
  if (running) await running;
  return syncExamRecords(headers);
}

/** 앱이 떠 있는 동안 — 열 때, 다시 돌아올 때, 이 폰에서 바뀐 뒤 잠시 있다가. */
export function watchExamRecords(headers: () => Record<string, string>): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = Date.now();
  const now = () => {
    clearTimeout(timer);
    timer = undefined;
    last = Date.now();
    void flushExamRecords(headers);
  };
  const off = onExamRecords((event) => {
    if (event !== "local" || !readAuthToken()) return;
    clearTimeout(timer);
    timer = setTimeout(now, 3000);
  });
  const onVisible = () => {
    if (!readAuthToken()) return;
    if (document.visibilityState === "hidden" ? timer !== undefined : Date.now() - last > 60_000) now();
  };
  document.addEventListener("visibilitychange", onVisible);
  void bringStudied().then(now);
  return () => {
    off();
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
