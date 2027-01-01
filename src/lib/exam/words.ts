import { hash, pieceAt, pieceTwice, rng, shuffled } from "../curriculum/quiz.ts";
import { loadBank, posGroup, type BankWord } from "../curriculum/vocabBank.ts";
import { dictLinesOf, loadWordSentences, type SentenceBook } from "../curriculum/wordSentencesLoad.ts";
import { noteAllStudied } from "../studied.ts";
import type { Choice, ItemExam } from "./items.ts";
import { markRecords } from "./marks.ts";
import { dayAfter, type Level } from "./mastery.ts";

/**
 * 목표 범위의 단어 — 단어 목록은 words-toeic.json(목표 점수마다 더해지는 단어, 낼 차례대로). 700은 공개 단어 목록 NGSL 1.2의 1~2000위와 TSL 1.2의 1~600위(토익·중간 단어 먼저, 아주 쉬운 800개는 맨 뒤), 900은 NGSL의 나머지, 990은 TSL의 나머지.
 * 뜻과 예문은 앱 사전의 것만 쓴다. 사전에 없거나 예문이 없는 단어와 기능어(the·of — 문법 항목이 묻는다)는 내지 않고 세지도 않는다.
 *
 * 확실히 익힘: 처음 보고 맞히면 이미 아는 단어라 7일 뒤 한 번만 더. 한 번이라도 틀리면 다른 날 세 번(1일 · 1일 · 7일 뒤). 익힌 것도 30일 뒤 다시.
 */
type WordList = Record<string, string[]>;
const LISTS: Partial<Record<ItemExam, () => Promise<{ default: WordList }>>> = { toeic: () => import("./words-toeic.json", { with: { type: "json" } }) };
export const hasWords = (exam: ItemExam): boolean => exam in LISTS;

export type GoalWord = { w: string; /** 이 목표 점수부터 범위에 든다. */ from: number; pos: string; topic: string; /** 앱 사전에서의 순위 — 앱 언어 뜻을 받을 묶음. */ rank: number; lines: { text: string; piece: string; ko: string }[]; /** 사전의 짧은 한국어 뜻. */ gloss?: string };
/** 단어마다 [더 맞혀야 할 횟수, 마지막으로 센 때, 마지막으로 답한 때, 맞았는가]. */
export type WordState = [left: number, counted: number, at: number, right: 0 | 1];
export type WordStates = Record<string, WordState>;

const AGAIN = 3;
/** 더 맞혀야 할 횟수마다 다음까지 쉬는 날. */
const REST = [30, 7, 1, 1] as const;
/** 틀린 단어를 그날 다시 묻기 전에 사이에 둘 다른 단어 수. */
const BETWEEN = 3;

export const wordLevel = (one: WordState | undefined): Level => (!one ? "none" : one[0] === 0 ? "sure" : "learning");
export const wordDue = (one: WordState): number => dayAfter(one[1], REST[one[0]]!);

export function advanceWord(before: WordState | undefined, right: boolean, at: number): WordState {
  if (!right) return [AGAIN, at, at, 0];
  if (!before) return [1, at, at, 1];
  return at >= wordDue(before) ? [Math.max(0, before[0] - 1), at, at, 1] : [before[0], before[1], at, 1];
}

/** 지금 물을 단어 — 오늘 틀려 다시 볼 것(사이에 셋을 두고) → 다시 물을 때가 된 것 → 새 단어. */
export function nextWord(words: readonly GoalWord[], states: WordStates, now = Date.now()): GoalWord | null {
  const met = words.filter((one) => states[one.w]);
  const missed = met.filter((one) => !states[one.w]![3] && wordDue(states[one.w]!) > now).sort((a, b) => states[a.w]![2] - states[b.w]![2]);
  const since = (one: GoalWord) => met.filter((other) => states[other.w]![2] > states[one.w]![2]).length;
  const due = met.filter((one) => wordDue(states[one.w]!) <= now).sort((a, b) => wordDue(states[a.w]!) - wordDue(states[b.w]!));
  return missed.find((one) => since(one) >= BETWEEN) ?? due[0] ?? words.find((one) => !states[one.w]) ?? missed[0] ?? null;
}

const vowel = (word: string) => /^[aeiou]/i.test(word);
/** 한국어 뜻에서 서로 겹치는 말 — 비슷한 뜻이면 둘 다 답이 될 수 있다. */
const senses = (gloss = "") => gloss.split(/[,·;/()\s]+/).map((one) => one.replace(/(하다|한|하게|히|의|적인)$/, "")).filter((one) => one.length > 1);

/** 예문의 빈칸에 들어갈 단어 고르기. 보기는 같은 품사의 범위 안 단어 — 주제가 다르고 뜻이 겹치지 않는 것. */
export function wordItem(words: readonly GoalWord[], word: GoalWord, state: WordState | undefined): Choice {
  // 같은 문장을 잇따라 내지 않게 — 틀린 뒤와 마지막 번은 두 번째 예문.
  const line = word.lines[state && state[0] % 2 ? word.lines.length - 1 : 0]!;
  const at = pieceAt(line.text, line.piece, "en");
  const before = line.text.slice(0, at);
  const article = /\b(an?) $/i.exec(before)?.[1];
  const mine = senses(word.gloss);
  const fits = (one: GoalWord) =>
    one.w !== word.w && posGroup(one.pos) === posGroup(word.pos) && one.topic !== word.topic &&
    (!article || vowel(one.w) === vowel(word.w)) && pieceAt(line.text.toLowerCase(), one.w, "en") < 0 &&
    !one.w.startsWith(word.w.slice(0, 5)) && !word.w.startsWith(one.w.slice(0, 5)) &&
    !senses(one.gloss).some((sense) => mine.some((own) => sense.includes(own) || own.includes(sense)));
  // 가까운 차례(비슷한 난이도)의 단어 열둘 가운데 셋.
  const here = words.indexOf(word);
  const near: GoalWord[] = [];
  for (let far = 1; far < words.length && near.length < 12; far += 1) for (const one of [words[here - far], words[here + far]]) if (one && fits(one)) near.push(one);
  const random = rng(`${word.w}|${line.text}`);
  const picked = shuffled(shuffled(near, random).slice(0, 3).concat(word), random);
  const cased = (w: string) => (/^[A-Z]/.test(line.piece) ? w[0]!.toUpperCase() + w.slice(1) : w);
  return { id: `w|${word.w}`, type: "vocab", text: `${before}____${line.text.slice(at + line.piece.length)}`, options: picked.map((one) => cased(one.w)), answer: picked.indexOf(word), ko: line.ko };
}

const decks = new Map<ItemExam, Promise<GoalWord[]>>();
/** 그 시험에서 낼 수 있는 단어 전부(낼 차례대로) — 고른 목표의 것은 from으로 거른다. */
export function loadGoalWords(exam: ItemExam): Promise<GoalWord[]> {
  const have = decks.get(exam);
  if (have) return have;
  const made = build(exam);
  decks.set(exam, made);
  made.catch(() => decks.delete(exam));
  return made;
}

async function build(exam: ItemExam): Promise<GoalWord[]> {
  const [list, bank, book, gloss] = await Promise.all([
    LISTS[exam]!().then((mod) => mod.default),
    loadBank("en"),
    loadWordSentences("en"),
    import("../curriculum/dictionary/en-gloss.json", { with: { type: "json" } }).then((mod) => mod.default as Record<string, string>),
  ]);
  return deckOf(list, bank, book, gloss);
}

export function deckOf(list: WordList, bank: readonly BankWord[], book: SentenceBook | null, gloss: Record<string, string>): GoalWord[] {
  const at = new Map(bank.map((one, rank) => [one.w.toLowerCase(), { one, rank }]));
  return Object.entries(list).flatMap(([from, words]) => words.map((w) => ({ w, from: Number(from) }))).flatMap(({ w, from }) => {
    const found = at.get(w.toLowerCase());
    if (!found || found.one.topic === "function" || posGroup(found.one.pos) === "function") return [];
    const lines = dictLinesOf(book, found.one.w).filter((line) => line.piece.toLowerCase() === found.one.w.toLowerCase() && pieceAt(line.text, line.piece, "en") >= 0 && !pieceTwice(line.text, line.piece, "en"));
    return lines.length ? [{ w: found.one.w, from, pos: found.one.pos, topic: found.one.topic ?? "", rank: found.rank, lines: lines.slice(0, 2).map(({ text, piece, ko }) => ({ text, piece, ko })), ...(gloss[found.one.w] ? { gloss: gloss[found.one.w] } : {}) }] : [];
  });
}

/** 이 폰의 기록 — 계정에는 단어를 스물여섯 묶음으로 나눠 한 줄씩(단어마다 한 줄이면 계정의 줄 수를 넘는다). */
const BUCKETS = 26;
const keyOf = (exam: ItemExam) => `examWords.v1.${exam}`;
const rowOf = (exam: ItemExam, word: string) => `k:${exam}:${hash(word) % BUCKETS}`;
const isState = (value: unknown): value is WordState => Array.isArray(value) && value.length === 4 && value.every((one) => typeof one === "number" && Number.isFinite(one)) && Number.isInteger(value[0]) && value[0] >= 0 && value[0] <= AGAIN;
const clean = (value: unknown): WordStates => (value && typeof value === "object" && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).filter(([, one]) => isState(one))) : {});

export function readWordStates(exam: ItemExam): WordStates {
  try {
    return clean(JSON.parse(globalThis.localStorage?.getItem(keyOf(exam)) ?? "{}"));
  } catch {
    return {};
  }
}

function writeWordStates(exam: ItemExam, states: WordStates): void {
  try {
    globalThis.localStorage?.setItem(keyOf(exam), JSON.stringify(states));
  } catch {
    // 못 쓰면 이번 화면에만.
  }
}

export function noteWord(exam: ItemExam, word: string, right: boolean, at = Date.now()): WordStates {
  const states = readWordStates(exam);
  states[word] = advanceWord(states[word], right, at);
  writeWordStates(exam, states);
  markRecords([rowOf(exam, word)]);
  noteAllStudied([{ kind: "word", id: word, at }]);
  return states;
}

export function wordRows(exam: ItemExam): [key: string, value: WordStates, at: number][] {
  const rows = new Map<string, WordStates>();
  for (const [word, state] of Object.entries(readWordStates(exam))) {
    const key = rowOf(exam, word);
    rows.set(key, { ...rows.get(key), [word]: state });
  }
  return [...rows].map(([key, value]) => [key, value, Math.max(...Object.values(value).map((one) => one[2]))]);
}

/** 계정에서 받은 묶음을 합친다 — 단어마다 나중에 답한 쪽. 이 폰에만 있던 답이 있으면 그 묶음을 다시 보내게 표시한다. */
export function mergeWords(exam: ItemExam, rows: readonly (readonly [key: string, value: unknown])[]): void {
  const mine = rows.filter(([key]) => key.startsWith(`k:${exam}:`));
  if (!mine.length) return;
  const states = readWordStates(exam);
  const ahead: string[] = [];
  for (const [key, value] of mine) {
    const theirs = clean(value);
    if (Object.entries(states).some(([word, state]) => rowOf(exam, word) === key && (theirs[word]?.[2] ?? 0) < state[2])) ahead.push(key);
    for (const [word, state] of Object.entries(theirs)) if ((states[word]?.[2] ?? 0) < state[2]) states[word] = state;
  }
  writeWordStates(exam, states);
  markRecords(ahead);
}

export function clearWords(exam: ItemExam): void {
  try {
    globalThis.localStorage?.removeItem(keyOf(exam));
  } catch {
    // 막혀 있으면 남긴 것도 없다.
  }
}
