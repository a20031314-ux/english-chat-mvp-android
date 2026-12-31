import type { QuizQuestion } from "../curriculum/quiz.ts";
import { hash, rng, shuffled } from "../curriculum/quiz.ts";
import type { ExamGroup, ExamText } from "./kit.ts";
import { markRecords, tellExamRecords } from "./marks.ts";
import raw from "./items.json" with { type: "json" };

/**
 * 고르기·순서 맞추기로 푸는 시험(토익 단문 빈칸, 토플 문장 만들기)의 문제와 푼 기록.
 * 문제는 직접 쓴 것만(기출·교재 문장 없음). 푼 기록은 이 폰에, 로그인했으면 계정에도(sync.ts).
 */
export type ItemExam = "toeic" | "toefl";
type Choice = { id: string; type: string; text: string; options: string[]; answer: number; ko: string; why: ExamText };
type Order = { id: string; type: string; lead: string; words: string[]; text: string; ko: string };
export type ExamItem = Choice | Order;

export const ITEMS = raw as { toeic: Choice[]; toefl: Order[] };
export const itemsOf = (exam: ItemExam): readonly ExamItem[] => ITEMS[exam];
const isOrder = (item: ExamItem): item is Order => "words" in item;

const type = (id: string, ko: string, en: string, ready = false) => ({ id, name: { ko, en }, ready });
export const ITEM_GROUPS: Record<ItemExam, readonly ExamGroup[]> = {
  toeic: [
    { id: "listening", name: { ko: "듣기", en: "Listening" }, where: { ko: "Part 1~4", en: "Parts 1–4" }, types: [type("photo", "사진 묘사", "Photographs"), type("response", "질의응답", "Question–Response"), type("talk", "대화", "Conversations"), type("speech", "담화", "Talks")] },
    { id: "blank", name: { ko: "단문 빈칸", en: "Incomplete sentences" }, where: { ko: "Part 5", en: "Part 5" }, types: [type("vocab", "어휘", "Vocabulary", true), type("form", "품사 자리", "Word forms", true), type("verb", "동사 형태", "Verb forms", true), type("link", "전치사·접속사", "Prepositions and conjunctions", true), type("other", "대명사·비교", "Pronouns and comparisons", true)] },
    { id: "reading", name: { ko: "장문", en: "Longer texts" }, where: { ko: "Part 6~7", en: "Parts 6–7" }, types: [type("text", "장문 빈칸", "Text completion"), type("passage", "독해", "Reading comprehension")] },
  ],
  toefl: [
    { id: "reading", name: { ko: "읽기", en: "Reading" }, types: [type("words", "단어 완성", "Complete the words"), type("daily", "생활 글", "Read in daily life"), type("academic", "학술 지문", "Academic passage")] },
    { id: "listening", name: { ko: "듣기", en: "Listening" }, types: [type("reply", "응답 고르기", "Choose a response"), type("talk", "대화", "Conversation"), type("notice", "안내 방송", "Announcement"), type("lecture", "강연", "Academic talk")] },
    { id: "writing", name: { ko: "쓰기", en: "Writing" }, types: [type("sentence", "문장 만들기", "Build a sentence", true), type("email", "이메일", "Write an email"), type("discussion", "학술 토론", "Academic discussion")] },
    { id: "speaking", name: { ko: "말하기", en: "Speaking" }, types: [type("repeat", "따라 말하기", "Listen and repeat"), type("interview", "인터뷰", "Take an interview")] },
  ],
};

/** 카드에 보일 문제. */
export function lineOf(item: ExamItem): string {
  return isOrder(item) ? `${item.lead}\n${shuffled(item.words, rng(item.id)).join(" / ")}` : item.text.replace("____", "______");
}

export function questionOf(item: ExamItem, locale: string): QuizQuestion {
  const gloss = { en: "", ko: item.ko };
  if (isOrder(item)) {
    return { kind: "order", text: item.text, words: item.words, tiles: shuffled(item.words.map((_, at) => at), rng(item.id)), spaced: true, gloss, from: item.id, lead: item.lead };
  }
  const [before = "", after = ""] = item.text.split("____");
  return {
    kind: "choose",
    text: item.text.replace("____", item.options[item.answer]!),
    before,
    after,
    options: item.options,
    answer: item.answer,
    gloss,
    from: item.id,
    prepared: { why: locale === "ko" ? item.why.ko : item.why.en, meaningLater: true },
  };
}

export type Solved = { id: string; right: boolean; at: number };
const KEEP = 2000;
const isSolved = (value: unknown): value is Solved => {
  const one = value as Solved | null;
  return Boolean(one) && typeof one!.id === "string" && typeof one!.right === "boolean" && typeof one!.at === "number";
};
const keyOf = (exam: ItemExam) => `examSolved.v1.${exam}`;

/** 푼 것 — 문제마다 마지막 하나, 새것부터. */
export function readSolved(exam: ItemExam): Solved[] {
  try {
    const parsed = JSON.parse(globalThis.localStorage?.getItem(keyOf(exam)) ?? "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSolved);
  } catch {
    return [];
  }
}

function writeSolved(exam: ItemExam, solved: readonly Solved[]): void {
  try {
    globalThis.localStorage?.setItem(keyOf(exam), JSON.stringify(lastSolved(solved).slice(0, KEEP)));
  } catch {
    // 못 쓰면 이번 화면에만.
  }
}

export function noteSolved(exam: ItemExam, id: string, right: boolean, at = Date.now()): void {
  writeSolved(exam, [{ id, right, at }, ...readSolved(exam)]);
  tellExamRecords("local");
}

/** 기록에서 지운다 — 다시 풀면 새로 남는다. */
export function dropSolved(exam: ItemExam, id: string): void {
  writeSolved(exam, readSolved(exam).filter((one) => one.id !== id));
  markRecords([], [`q:${exam}:${id}`]);
}

/** 계정에서 받은 것을 합친다 — 문제마다 나중에 푼 것이 남는다. gone은 다른 기기에서 지운 문제와 그때. */
export function mergeSolved(exam: ItemExam, values: readonly unknown[], gone: ReadonlyMap<string, number> = new Map()): void {
  const theirs = values.filter(isSolved).map(({ id, right, at }) => ({ id, right, at }));
  if (!theirs.length && !gone.size) return;
  const mine = readSolved(exam).filter((one) => one.at > (gone.get(one.id) ?? 0));
  writeSolved(exam, [...theirs, ...mine].sort((a, b) => b.at - a.at));
}

export function clearSolved(exam: ItemExam): void {
  try {
    globalThis.localStorage?.removeItem(keyOf(exam));
  } catch {
    // 막혀 있으면 남긴 것도 없다.
  }
}

/** 문제마다 마지막으로 푼 것 하나씩, 새것부터. */
export function lastSolved(solved: readonly Solved[]): Solved[] {
  const seen = new Set<string>();
  return solved.filter((one) => !seen.has(one.id) && Boolean(seen.add(one.id)));
}

/** 다음 문제 — 안 푼 것(유형을 돌아가며) → 마지막에 틀린 것 → 푼 지 오래된 것. */
export function pickItem(items: readonly ExamItem[], solved: readonly Solved[], typeId?: string): ExamItem | null {
  const mine = items.filter((item) => !typeId || item.type === typeId);
  const last = new Map(lastSolved(solved).map((one) => [one.id, one]));
  const fresh = mine.filter((item) => !last.has(item.id));
  if (fresh.length) {
    const done = (type: string) => mine.filter((item) => item.type === type && last.has(item.id)).length;
    return [...fresh].sort((a, b) => done(a.type) - done(b.type) || hash(a.id) - hash(b.id))[0]!;
  }
  return [...mine].sort((a, b) => Number(last.get(a.id)!.right) - Number(last.get(b.id)!.right) || last.get(a.id)!.at - last.get(b.id)!.at)[0] ?? null;
}
