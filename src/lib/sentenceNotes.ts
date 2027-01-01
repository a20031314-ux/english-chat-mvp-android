/**
 * 문장마다 이 폰에 남긴 것 — 해석, 그리고 예전 분석 창에서 물은 질문과 답.
 * 해석은 같은 문장을 다시 열 때 그대로 보이게 읽고 쓴다. 질문과 답은 이제 더하지 않지만 지우지도 않는다:
 * 읽은 그대로 다시 쓰고, 오래된 것을 정리할 때도 질문이 든 것은 남긴다.
 */

export type AskTurn = { question: string; answer: string; at: number };

export type AskThread = {
  id: string;
  /** The words the questions are about, as they appear in the sentence. */
  selected: string;
  turns: AskTurn[];
};

export type SentenceNote = {
  sentence: string;
  /** Language the sentence is in. */
  language: string;
  /** Language the translation and answers are written in. */
  uiLanguage: string;
  translation?: string;
  units?: string[];
  threads: AskThread[];
  updatedAt: number;
};

export type SentenceNoteStore = Record<string, SentenceNote>;

export const SENTENCE_NOTES_STORAGE_KEY = "sentenceNotes.v1";
export const MAX_NOTES = 400;
export const MAX_THREADS_PER_NOTE = 12;
export const MAX_TURNS_PER_THREAD = 8;

const MAX_TEXT = 1200;

export function normalizeSentence(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function sentenceNoteKey(
  sentence: string,
  language: string,
  uiLanguage: string,
): string {
  return `${language}>${uiLanguage}:${normalizeSentence(sentence)}`;
}

function readString(value: unknown, max = MAX_TEXT): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function readTurn(value: unknown): AskTurn | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const question = readString(row.question, 300);
  const answer = readString(row.answer);
  if (!question || !answer) return null;
  const at = typeof row.at === "number" && Number.isFinite(row.at) ? row.at : 0;
  return { question, answer, at };
}

function readThread(value: unknown): AskThread | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const id = readString(row.id, 64);
  const selected = normalizeSentence(readString(row.selected, 600));
  const turns = Array.isArray(row.turns)
    ? row.turns
        .map(readTurn)
        .filter((turn): turn is AskTurn => turn !== null)
        .slice(-MAX_TURNS_PER_THREAD)
    : [];
  if (!id || !selected || turns.length === 0) return null;
  return { id, selected, turns };
}

function readNote(value: unknown): SentenceNote | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const sentence = normalizeSentence(readString(row.sentence, 600));
  const language = readString(row.language, 16);
  const uiLanguage = readString(row.uiLanguage, 16);
  if (!sentence || !language || !uiLanguage) return null;
  const translation = readString(row.translation) || undefined;
  const units = Array.isArray(row.units)
    ? row.units.map((unit) => readString(unit, 120)).filter(Boolean).slice(0, 40)
    : undefined;
  const threads = Array.isArray(row.threads)
    ? row.threads
        .map(readThread)
        .filter((thread): thread is AskThread => thread !== null)
        .slice(-MAX_THREADS_PER_NOTE)
    : [];
  const updatedAt =
    typeof row.updatedAt === "number" && Number.isFinite(row.updatedAt)
      ? row.updatedAt
      : 0;
  return {
    sentence,
    language,
    uiLanguage,
    ...(translation ? { translation } : {}),
    ...(units ? { units } : {}),
    threads,
    updatedAt,
  };
}

/** Parse what localStorage held; anything malformed is dropped, not thrown. */
export function parseNoteStore(raw: string | null): SentenceNoteStore {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return {};
  const store: SentenceNoteStore = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const note = readNote(value);
    if (note && key === sentenceNoteKey(note.sentence, note.language, note.uiLanguage)) {
      store[key] = note;
    }
  }
  return store;
}

/** 해석만 든 것은 최근 것부터 max개까지, 질문이 든 것은 모두 남긴다. */
export function pruneNoteStore(
  store: SentenceNoteStore,
  max = MAX_NOTES,
): SentenceNoteStore {
  const entries = Object.entries(store);
  if (entries.length <= max) return store;
  const asked = entries.filter(([, note]) => note.threads.length);
  const rest = entries.filter(([, note]) => !note.threads.length).sort((a, b) => b[1].updatedAt - a[1].updatedAt);
  return Object.fromEntries([...asked, ...rest.slice(0, Math.max(1, max - asked.length))]);
}

type NoteIdentity = { sentence: string; language: string; uiLanguage: string };

function baseNote(identity: NoteIdentity, now: number): SentenceNote {
  return {
    sentence: normalizeSentence(identity.sentence),
    language: identity.language,
    uiLanguage: identity.uiLanguage,
    threads: [],
    updatedAt: now,
  };
}

export function findNote(
  store: SentenceNoteStore,
  identity: NoteIdentity,
): SentenceNote | null {
  return (
    store[sentenceNoteKey(identity.sentence, identity.language, identity.uiLanguage)] ??
    null
  );
}

function withNote(
  store: SentenceNoteStore,
  identity: NoteIdentity,
  now: number,
  change: (note: SentenceNote) => SentenceNote,
): SentenceNoteStore {
  const key = sentenceNoteKey(identity.sentence, identity.language, identity.uiLanguage);
  const current = store[key] ?? baseNote(identity, now);
  return pruneNoteStore({ ...store, [key]: { ...change(current), updatedAt: now } });
}

export function withTranslation(
  store: SentenceNoteStore,
  identity: NoteIdentity,
  translation: string,
  now = Date.now(),
): SentenceNoteStore {
  const cleaned = readString(translation);
  if (!cleaned) return store;
  return withNote(store, identity, now, (note) => ({ ...note, translation: cleaned }));
}

// ---- device storage -------------------------------------------------------

function readDeviceStore(): SentenceNoteStore {
  try {
    if (typeof window === "undefined") return {};
    return parseNoteStore(window.localStorage.getItem(SENTENCE_NOTES_STORAGE_KEY));
  } catch {
    return {};
  }
}

function writeDeviceStore(store: SentenceNoteStore) {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(SENTENCE_NOTES_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Storage full or blocked: the line still works, it just will not remember.
  }
}

export function loadSentenceNote(identity: NoteIdentity): SentenceNote | null {
  return findNote(readDeviceStore(), identity);
}

export function saveSentenceTranslation(identity: NoteIdentity, translation: string) {
  writeDeviceStore(withTranslation(readDeviceStore(), identity, translation));
}

