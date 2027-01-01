import {
  coerceLanguageCode,
  DEFAULT_LEARNING_LANGUAGE_CODE,
  type LearningLanguageCode,
} from "./learningLanguages.ts";
import { markRecords } from "./exam/marks.ts";
import { listWordSpans } from "./textTokens.ts";

export const VOCABULARY_STORAGE_KEY = "vocabularyEntries";
export type VocabSense = {
  gloss: string;
  partOfSpeech?: string;
  example?: string;
};

/** 저장할 때 읽던 문장 — 그 단어 카드의 예문. mark = 그 문장에서 그 단어가 있는 자리, from = 어느 글(read)·영상(scene)의 몇 번째 문장인지(다시 열 때). */
export type SavedLine = { text: string; mark?: [number, number]; ko?: string; at: number; from?: { at: "read" | "scene"; id: string; s: number; title: string } };
/** 한 단어에 남기는 문장 수 — 넘으면 오래된 것부터 지운다. */
const LINES_MAX = 5;

export type VocabularyEntry = {
  id: string;
  /** Headword in the learning (target) language */
  word: string;
  /** Primary / representative meaning in the UI language */
  gloss: string;
  /** Other common meanings when the word is polysemous */
  senses?: VocabSense[];
  /** Optional example sentence in the target language */
  example?: string;
  /** 저장한 자리의 문장, 새것부터 */
  lines?: SavedLine[];
  /** Optional part of speech for the primary sense */
  partOfSpeech?: string;
  /** Reading / pronunciation (kanji, pinyin, …) */
  reading?: string;
  /** Learning language this entry belongs to (legacy rows → "en") */
  languageCode: LearningLanguageCode;
  createdAt: number;
};

export type VocabLookupResult = {
  word: string;
  gloss: string;
  senses?: VocabSense[];
  example?: string;
  partOfSpeech?: string;
  /** Reading / pronunciation for characters (e.g. kanji 音読み・訓読み, pinyin). */
  reading?: string;
};

function asOptionalLine(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeVocabSenses(raw: unknown): VocabSense[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: VocabSense[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const gloss = asOptionalLine(o.gloss) || asOptionalLine(o.meaning);
    if (!gloss) continue;
    const key = gloss.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const partOfSpeech = asOptionalLine(o.partOfSpeech);
    const example = asOptionalLine(o.example);
    out.push({
      gloss,
      ...(partOfSpeech ? { partOfSpeech } : {}),
      ...(example ? { example } : {}),
    });
    if (out.length >= 6) break;
  }
  return out;
}

export function vocabSensesOf(
  item: Pick<VocabLookupResult, "gloss" | "partOfSpeech" | "senses">,
): VocabSense[] {
  if (item.senses && item.senses.length > 0) return item.senses;
  const gloss = item.gloss.trim();
  if (!gloss) return [];
  return [
    {
      gloss,
      ...(item.partOfSpeech?.trim()
        ? { partOfSpeech: item.partOfSpeech.trim() }
        : {}),
    },
  ];
}

export function assembleVocabLookup(
  word: string,
  raw: Record<string, unknown>,
): VocabLookupResult | null {
  const head = normalizeVocabHeadword(word) || word.trim();
  if (!head) return null;
  const fallbackPos = asOptionalLine(raw.partOfSpeech);
  let senses = normalizeVocabSenses(raw.senses);
  if (senses.length === 0) {
    const gloss = asOptionalLine(raw.gloss);
    if (gloss) {
      senses = [
        {
          gloss,
          ...(fallbackPos ? { partOfSpeech: fallbackPos } : {}),
        },
      ];
    }
  }
  if (senses.length === 0) return null;
  const example =
    asOptionalLine(raw.example) || asOptionalLine(senses[0].example);
  const reading = asOptionalLine(raw.reading);
  return {
    word: head,
    gloss: senses[0].gloss,
    senses,
    ...(senses[0].partOfSpeech
      ? { partOfSpeech: senses[0].partOfSpeech }
      : {}),
    ...(example ? { example } : {}),
    ...(reading ? { reading } : {}),
  };
}

function normalizeLines(raw: unknown): SavedLine[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, LINES_MAX).flatMap((one: Partial<SavedLine> | null): SavedLine[] => {
    const text = asOptionalLine(one?.text);
    if (!text) return [];
    const ko = asOptionalLine(one?.ko);
    const from = one?.from;
    const [start, end] = Array.isArray(one?.mark) ? one.mark : [];
    return [
      {
        text,
        ...(Number.isInteger(start) && Number.isInteger(end) && start! >= 0 && end! > start! && end! <= text.length ? { mark: [start!, end!] as [number, number] } : {}),
        ...(ko ? { ko } : {}),
        at: typeof one?.at === "number" ? one.at : 0,
        ...((from?.at === "read" || from?.at === "scene") && typeof from.id === "string" && Number.isInteger(from.s) && typeof from.title === "string" ? { from: { at: from.at, id: from.id, s: from.s, title: from.title } } : {}),
      },
    ];
  });
}

function normalizeEntry(raw: unknown): VocabularyEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id.trim()) return null;
  if (typeof o.word !== "string" || !o.word.trim()) return null;
  if (typeof o.gloss !== "string") return null;
  const createdAt =
    typeof o.createdAt === "number" && Number.isFinite(o.createdAt)
      ? o.createdAt
      : Date.now();
  const senses = normalizeVocabSenses(o.senses);
  const lines = normalizeLines(o.lines);
  return {
    id: o.id,
    word: o.word.trim(),
    gloss: o.gloss.trim(),
    languageCode: coerceLanguageCode(o.languageCode),
    createdAt,
    ...(typeof o.example === "string" && o.example.trim()
      ? { example: o.example.trim() }
      : {}),
    ...(typeof o.partOfSpeech === "string" && o.partOfSpeech.trim()
      ? { partOfSpeech: o.partOfSpeech.trim() }
      : {}),
    ...(typeof o.reading === "string" && o.reading.trim()
      ? { reading: o.reading.trim() }
      : {}),
    ...(senses.length > 0 ? { senses } : {}),
    ...(lines.length > 0 ? { lines } : {}),
  };
}

export function loadVocabulary(): VocabularyEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(VOCABULARY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const entries = parsed
      .map(normalizeEntry)
      .filter((e): e is VocabularyEntry => e !== null)
      .sort((a, b) => b.createdAt - a.createdAt);
    // Quietly backfill languageCode on legacy rows so data is never lost.
    const needsRewrite = parsed.some(
      (row) =>
        row &&
        typeof row === "object" &&
        !isLearningLanguageCodeField(
          (row as Record<string, unknown>).languageCode,
        ),
    );
    if (needsRewrite && entries.length > 0) {
      persistVocabulary(entries);
    }
    return entries;
  } catch {
    return [];
  }
}

function isLearningLanguageCodeField(value: unknown): boolean {
  return coerceLanguageCode(value) === value;
}

function persistVocabulary(entries: readonly VocabularyEntry[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(VOCABULARY_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // ignore quota / private mode
  }
}

/** 이보다 많으면 오래된 것부터 지운다. */
const VOCABULARY_MAX = 1000;

/** 계정과 맞추는 줄 이름(exam/records.ts) — 같은 단어는 어느 폰에서 저장해도 한 줄(cyrb53). */
export function vocabularyKey(entry: Pick<VocabularyEntry, "word" | "languageCode">): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (const char of entry.word.trim().toLowerCase()) {
    const code = char.codePointAt(0)!;
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `w:${entry.languageCode}.${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`;
}

/** 새 목록(새것부터)을 남기고, 더하거나 바꾸거나 지운 단어를 표시한다. */
export function keepVocabulary(entries: readonly VocabularyEntry[]): void {
  const print = (one: VocabularyEntry) => JSON.stringify(normalizeEntry(one));
  const before = new Map(loadVocabulary().map((one) => [vocabularyKey(one), print(one)]));
  const kept = entries.slice(0, VOCABULARY_MAX);
  persistVocabulary(kept);
  const after = new Map(kept.map((one) => [vocabularyKey(one), print(one)]));
  markRecords([...after].filter(([key, text]) => before.get(key) !== text).map(([key]) => key), [...before.keys()].filter((key) => !after.has(key)));
}

export const vocabularyRows = (): [string, VocabularyEntry][] => loadVocabulary().map((one) => [vocabularyKey(one), one]);

/** 계정에서 받은 단어를 합친다. */
export function mergeVocabulary(values: readonly unknown[], gone: readonly string[]): void {
  const theirs = values.map(normalizeEntry).filter((one): one is VocabularyEntry => one !== null);
  if (!theirs.length && !gone.length) return;
  const out = new Set([...theirs.map(vocabularyKey), ...gone]);
  const all = [...theirs, ...loadVocabulary().filter((one) => !out.has(vocabularyKey(one)))].sort((a, b) => b.createdAt - a.createdAt);
  persistVocabulary(all.slice(0, VOCABULARY_MAX));
  markRecords([], all.slice(VOCABULARY_MAX).map(vocabularyKey));
}

export function clearVocabulary(): void {
  try {
    globalThis.localStorage?.removeItem(VOCABULARY_STORAGE_KEY);
  } catch {
    // 막혀 있으면 남긴 것도 없다.
  }
}

export function isWordSaved(
  entries: VocabularyEntry[],
  word: string,
  languageCode?: LearningLanguageCode,
) {
  const key = word.trim().toLowerCase();
  return entries.some(
    (e) =>
      e.word.trim().toLowerCase() === key &&
      (languageCode == null || e.languageCode === languageCode),
  );
}

export function makeVocabId(word: string) {
  return `vocab-${word.trim().toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`;
}

const ENGLISH_STOPWORDS = new Set(
  [
    "a",
    "an",
    "the",
    "and",
    "or",
    "but",
    "if",
    "then",
    "else",
    "when",
    "where",
    "what",
    "which",
    "who",
    "whom",
    "how",
    "why",
    "is",
    "am",
    "are",
    "was",
    "were",
    "be",
    "been",
    "being",
    "have",
    "has",
    "had",
    "do",
    "does",
    "did",
    "will",
    "would",
    "can",
    "could",
    "should",
    "may",
    "might",
    "must",
    "shall",
    "to",
    "of",
    "in",
    "on",
    "at",
    "for",
    "from",
    "by",
    "with",
    "as",
    "into",
    "about",
    "over",
    "after",
    "before",
    "between",
    "under",
    "again",
    "further",
    "once",
    "here",
    "there",
    "all",
    "any",
    "both",
    "each",
    "few",
    "more",
    "most",
    "other",
    "some",
    "such",
    "no",
    "nor",
    "not",
    "only",
    "own",
    "same",
    "so",
    "than",
    "too",
    "very",
    "just",
    "also",
    "i",
    "me",
    "my",
    "myself",
    "we",
    "our",
    "ours",
    "you",
    "your",
    "yours",
    "he",
    "him",
    "his",
    "she",
    "her",
    "hers",
    "it",
    "its",
    "they",
    "them",
    "their",
    "theirs",
    "this",
    "that",
    "these",
    "those",
    "im",
    "ive",
    "id",
    "ill",
    "youre",
    "youve",
    "dont",
    "doesnt",
    "didnt",
    "isnt",
    "arent",
    "wasnt",
    "werent",
    "havent",
    "hasnt",
    "hadnt",
    "wont",
    "wouldnt",
    "cant",
    "couldnt",
    "shouldnt",
    "lets",
    "thats",
    "theres",
    "heres",
    "whats",
    "whos",
    "hows",
    "wheres",
    "whens",
    "whys",
    "ok",
    "okay",
    "oh",
    "ah",
    "uh",
    "um",
    "yeah",
    "yes",
    "no",
    "hi",
    "hello",
    "hey",
    "please",
    "thanks",
    "thank",
    "got",
    "get",
    "getting",
    "go",
    "going",
    "gone",
    "went",
  ].map((w) => w.toLowerCase()),
);

/** Strip leading/trailing punctuation so "imbatível." → "imbatível". */
export function normalizeVocabHeadword(raw: string): string {
  let s = raw.replace(/\s+/g, " ").trim();
  if (!s) return "";
  // Keep letters/marks/numbers/internal apostrophes & hyphens; peel edge punct.
  s = s.replace(/^[^\p{L}\p{M}\p{N}]+/u, "").replace(/[^\p{L}\p{M}\p{N}]+$/u, "");
  // Common dangling quotes/apostrophes after peel
  s = s.replace(/^['’]+|['’]+$/g, "").trim();
  return s;
}

function foldEnglishStopKey(token: string): string {
  return token.toLowerCase().replace(/['’]/g, "");
}

function isEnglishStopwordToken(token: string): boolean {
  if (!/^[A-Za-z'’]+$/.test(token)) return false;
  const lower = token.toLowerCase();
  const folded = foldEnglishStopKey(token);
  return ENGLISH_STOPWORDS.has(lower) || ENGLISH_STOPWORDS.has(folded);
}

/** Whether a token is worth offering as a vocabulary save target. */
export function isLearnableEnglishWord(token: string): boolean {
  const cleaned = normalizeVocabHeadword(token);
  if (!cleaned) return false;
  // Kanji can be a one-character word (木, 山). Kana/Hangul need 2+
  // so lone particles and syllables are not treated as vocabulary.
  if (/^[\u3400-\u9fff]+$/u.test(cleaned)) {
    return Array.from(cleaned).length >= 1;
  }
  if (/^[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+$/u.test(cleaned)) {
    return Array.from(cleaned).length >= 2;
  }
  if (cleaned.length < 3) return false;
  if (!/^[\p{L}\p{M}][\p{L}\p{M}'’]*(?:-[\p{L}\p{M}'’]*)*$/u.test(cleaned)) {
    return false;
  }
  // English stopwords / bare contractions only apply to ASCII Latin tokens.
  if (isEnglishStopwordToken(cleaned)) {
    return false;
  }
  return true;
}

/** Any word or known multi-word phrase that can be tapped to look up. */
export function isLookupableEnglishWord(token: string): boolean {
  const cleaned = normalizeVocabHeadword(token);
  if (cleaned.length < 1) return false;
  if (/^[\p{L}\p{M}][\p{L}\p{M}'’]*(?:-[\p{L}\p{M}'’]*)*$/u.test(cleaned)) {
    return true;
  }
  // Multi-word phrase (spaces between letter tokens)
  return /^[\p{L}\p{M}][\p{L}\p{M}'’]*(?:-[\p{L}\p{M}'’]*)?(?:\s+[\p{L}\p{M}][\p{L}\p{M}'’]*(?:-[\p{L}\p{M}'’]*)?)+$/u.test(
    cleaned,
  );
}

function normalizeVocabSpan(value: string) {
  return value
    .replace(/\s+/g, " ")
    .replace(/[。．.!?！？…]+$/u, "")
    .trim()
    .toLowerCase();
}

/** Whole sentences and long clauses are not vocab-book items. */
export function isSentenceVocabUnit(text: string, contextSentence?: string) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return true;
  const span = normalizeVocabSpan(cleaned);
  if (
    contextSentence &&
    span &&
    span === normalizeVocabSpan(contextSentence)
  ) {
    return true;
  }
  const words = listWordSpans(cleaned);
  if (words.length >= 6) return true;
  if (words.length >= 4 && /[.!?。．！？…]$/u.test(cleaned)) return true;
  return false;
}

export function saveVocabularyWords(
  existing: VocabularyEntry[],
  items: VocabLookupResult[],
  languageCode: LearningLanguageCode = DEFAULT_LEARNING_LANGUAGE_CODE,
): VocabularyEntry[] {
  const next = [...existing];
  for (const item of items) {
    const word = normalizeVocabHeadword(item.word) || item.word.trim();
    const gloss = item.gloss.trim();
    if (!word || !gloss) continue;
    if (isWordSaved(next, word, languageCode)) continue;
    const senses = vocabSensesOf(item);
    next.unshift({
      id: makeVocabId(word),
      word,
      gloss,
      languageCode,
      createdAt: Date.now(),
      ...(senses.length > 1 ? { senses } : {}),
      ...(item.example ? { example: item.example } : {}),
      ...(item.partOfSpeech ? { partOfSpeech: item.partOfSpeech } : {}),
      ...(item.reading ? { reading: item.reading } : {}),
    });
  }
  return next;
}

/** 단어를 그 문장과 함께 저장한다. 이미 저장한 단어면 문장만 더한다(같은 문장은 한 번). */
export function saveWithLine(existing: VocabularyEntry[], item: VocabLookupResult, languageCode: LearningLanguageCode, line: SavedLine): VocabularyEntry[] {
  const key = vocabularyKey({ word: normalizeVocabHeadword(item.word) || item.word, languageCode });
  const had = existing.some((one) => vocabularyKey(one) === key);
  return saveVocabularyWords(existing, [item], languageCode).map((one) =>
    vocabularyKey(one) === key ? { ...one, ...(had ? {} : { createdAt: line.at }), lines: [line, ...(one.lines ?? []).filter((old) => old.text !== line.text)].slice(0, LINES_MAX) } : one,
  );
}

/** 그 문장을 뺀다. 문장과 함께 처음 저장한 단어는 남은 문장이 없으면 단어도 지운다. */
export function dropLine(existing: VocabularyEntry[], word: string, languageCode: LearningLanguageCode, text: string): VocabularyEntry[] {
  const key = vocabularyKey({ word, languageCode });
  return existing.flatMap((one) => {
    const gone = vocabularyKey(one) === key ? one.lines?.find((line) => line.text === text) : undefined;
    if (!gone) return [one];
    const lines = one.lines!.filter((line) => line !== gone);
    const first = one.createdAt === gone.at;
    if (first && !lines.length) return [];
    return [{ ...one, ...(first ? { createdAt: lines.at(-1)!.at } : {}), lines: lines.length ? lines : undefined }];
  });
}
