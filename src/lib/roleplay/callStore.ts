/**
 * 저장된 AI 통화 목록을 화면 여럿이 같이 본다(2026-10-23, conversation-unify 3단계):
 * 통화 화면(CallHost)이 쓰고, AI 대화는 그 대화 안에 🗒 통화 기록 카드로, 지난 대화 서랍은 목록으로 읽는다.
 * 저장은 이 폰(`roleplayConversations`, saved.ts, 최근 20통), 로그인했으면 글만 계정에도(exam/sync.ts, 열쇠 `c:` — 사용자 2027-01-01 "계정에도 저장"). 녹음은 없다.
 */
import { markRecords, tellExamRecords } from "../exam/marks.ts";
import { MAX_SAVED_CONVERSATIONS, normalizeSaved, readSaved, removeSaved, SAVED_CONVERSATIONS_KEY, stateToResume, upsertSaved, writeSaved, type SavedConversation } from "./saved.ts";
import { forgetCallDay, noteCallDay } from "./callDays.ts";

const EMPTY: SavedConversation[] = [];
let cache: { store: Storage | undefined; list: SavedConversation[] } | null = null;
const listeners = new Set<() => void>();

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function readCalls(): SavedConversation[] {
  const store = storage();
  if (cache?.store !== store || !cache) cache = { store, list: store ? readSaved(store) : EMPTY };
  return cache.list;
}

export function readCallsOnServer(): SavedConversation[] {
  return EMPTY;
}

export function subscribeCalls(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function write(next: SavedConversation[]) {
  const store = storage();
  cache = { store, list: next };
  if (store) writeSaved(store, next);
  listeners.forEach((listener) => listener());
}

export function keepCall(conversation: SavedConversation): void {
  const before = readCalls();
  const next = upsertSaved(before, conversation);
  write(next);
  dropped(before, next);
  // 통화 중에는 말할 때마다 저장된다 — 계정에는 끝난 뒤에(끊긴 통화는 앱을 다시 열 때).
  if (conversation.finishedAt) tellExamRecords("local");
  // Logbank 주·월 정리용 숫자 한 줄(통화 기록은 20개만 남음 — callDays.ts).
  noteCallDay(conversation);
}

export function discardCall(id: string): void {
  const gone = readCalls().find((row) => row.id === id);
  write(removeSaved(readCalls(), id));
  markRecords([], [rowKey(id)]);
  if (gone) forgetCallDay(gone.language, id);
}

// ── 계정과 맞추기(exam/sync.ts) ─────────────────────────────────────────────────────────────────

const rowKey = (id: string) => `c:${id}`;
/** 20통 밖으로 밀려난 통화는 계정에서도 지운다 — 두지 않으면 맞출 때마다 다시 받는다. */
function dropped(before: readonly SavedConversation[], next: readonly SavedConversation[]): void {
  markRecords([], before.filter((row) => !next.some((one) => one.id === row.id)).map((row) => rowKey(row.id)));
}

/** 막힌 차례마다 그때까지의 대화가 통째로 들어 있어, 아주 긴 통화는 그것을 빼고 보낸다. */
const ROOM = 300_000;
/** 계정에 넣을 줄 — [열쇠, 마지막으로 말한 때, 값]. 말하던 순간의 상태는 뺀다. */
export function callRows(): [string, number, SavedConversation][] {
  return readCalls().map((call) => {
    const value = { ...call, state: stateToResume(call.state) };
    const fits = JSON.stringify(value).length <= ROOM;
    return [rowKey(call.id), call.updatedAt, fits ? value : { ...value, said: value.said.map((line) => ({ ...line, stuck: undefined })) }];
  });
}

/** 계정에서 받은 것 — 같은 통화는 나중에 말한 쪽. */
export function mergeCalls(values: readonly unknown[], gone: readonly string[]): void {
  if (!values.length && !gone.length) return;
  const all = new Map(readCalls().filter((row) => !gone.includes(row.id)).map((row) => [row.id, row]));
  for (const value of values) {
    const row = normalizeSaved(value);
    if (row && row.updatedAt > (all.get(row.id)?.updatedAt ?? 0)) all.set(row.id, row);
  }
  const before = [...all.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  const next = before.slice(0, MAX_SAVED_CONVERSATIONS);
  write(next);
  dropped(before, next);
}

export function clearCalls(): void {
  write([]);
  try {
    storage()?.removeItem(SAVED_CONVERSATIONS_KEY);
  } catch {
    // 막혀 있으면 남긴 것도 없다.
  }
}
