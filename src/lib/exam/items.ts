import type { QuizQuestion } from "../curriculum/quiz.ts";
import { hash, rng, shuffled } from "../curriculum/quiz.ts";
import type { ExamGroup } from "./kit.ts";
import { markRecords, tellExamRecords } from "./marks.ts";
import { noteAllStudied } from "../studied.ts";
import type { Explain } from "./notes.ts";
import toeic from "./toeic.json" with { type: "json" };
import toefl from "./toefl.json" with { type: "json" };

/**
 * 토익·토플의 문제와 푼 기록. 문제는 직접 쓴 것만(기출·교재 문장 없음), 시험마다 파일 하나(toeic.json·toefl.json).
 * 지문이나 소리 하나에 문제가 여럿이면 sets에 지문을 두고 문제가 set으로 가리킨다. 푼 기록은 이 폰에, 로그인했으면 계정에도(sync.ts).
 */
export type ItemExam = "toeic" | "toefl";
/** 목표 범위의 항목(points.ts) — 범위 안의 문제에만. */
type InGoal = { point?: string };
export type Choice = InGoal & { id: string; type: string; /** 지문·소리(ExamSet id) — 없으면 text의 ____ 자리가 빈칸. */ set?: string; /** 물음과 보기 글을 답한 뒤에만 보임(소리로만 나오는 문제). */ hidden?: true; text: string; options: string[]; answer: number; ko?: string } & Explain;
type Order = InGoal & { id: string; type: string; lead: string; words: string[]; text: string; ko: string } & Explain;
/** 단어 완성 — parts는 글과 [보이는 앞 글자, 칠 글자]가 번갈아. 문단 하나가 한 문제. */
export type Words = InGoal & { id: string; type: string; text: string; parts: (string | [string, string])[]; ko: string } & Explain;
export type ExamItem = Choice | Order | Words;
/** 여러 문제가 같이 쓰는 지문이나 소리. body가 여럿이면 이중·삼중 지문. 글에는 **굵게**, *기울임*, `- ` 목록, `| a | b |` 표를 쓸 수 있다. */
export type ExamSet = { id: string; type: string; title?: string; kind?: string; body?: string | string[]; /** public/exam/<시험>/ 아래 파일 이름. */ audio?: string; image?: string; /** 소리의 대본 [말한 사람, 문장, 한국어]. */ lines?: [string, string, string][]; /** 지문의 한국어. */ ko?: string };

const DATA = { toeic, toefl } as unknown as Record<ItemExam, { sets?: ExamSet[]; items: ExamItem[] }>;
export const itemsOf = (exam: ItemExam): readonly ExamItem[] => DATA[exam].items;
export const setsOf = (exam: ItemExam): readonly ExamSet[] => DATA[exam].sets ?? [];
export const isOrder = (item: ExamItem): item is Order => "words" in item;
export const isWords = (item: ExamItem): item is Words => "parts" in item;
export const isChoice = (item: ExamItem): item is Choice => "options" in item;
export const setOf = (exam: ItemExam, item: ExamItem): ExamSet | null => (isChoice(item) && item.set ? (setsOf(exam).find((one) => one.id === item.set) ?? null) : null);

/** 지문의 글 — 장문 빈칸은 upto번까지 정답을 채우고(뒤 문제의 답은 그대로 ___(n)). 소리는 대본 줄마다. */
export function textsOf(exam: ItemExam, set: ExamSet, upto: number): string[] {
  if (set.lines) return set.lines.map(([, line]) => line);
  const mine = itemsOf(exam).filter((one): one is Choice => isChoice(one) && one.set === set.id);
  return (Array.isArray(set.body) ? set.body : [set.body ?? ""]).map((body) => body.replace(/___\((\d)\)/g, (blank, n) => (Number(n) <= upto ? mine[Number(n) - 1]!.options[mine[Number(n) - 1]!.answer]! : blank)));
}
/** 한 문장 문제에서 정답을 채운 문장. */
export const filled = (item: Choice): string => item.text.replace("____", item.options[item.answer]!);

/** 이어서 푸는 묶음 — 그 문제부터 같은 지문의 끝까지. 지문이 없으면 그 문제 하나. */
export const unitOf = (exam: ItemExam, item: ExamItem): ExamItem[] => mates(exam, item).slice(placeInSet(exam, item) - 1);
/** 그 지문의 몇 번째 문제인가(1부터). */
export const placeInSet = (exam: ItemExam, item: ExamItem): number => mates(exam, item).indexOf(item) + 1;
const mates = (exam: ItemExam, item: ExamItem): ExamItem[] => {
  const set = setOf(exam, item)?.id;
  return set ? itemsOf(exam).filter((one) => isChoice(one) && one.set === set) : [item];
};

const type = (id: string, ko: string, en: string, ready = false) => ({ id, name: { ko, en }, ready });
export const ITEM_GROUPS: Record<ItemExam, readonly ExamGroup[]> = {
  toeic: [
    { id: "listening", name: { ko: "듣기", en: "Listening" }, where: { ko: "Part 1~4", en: "Parts 1–4" }, types: [type("photo", "사진 묘사", "Photographs", true), type("response", "질의응답", "Question–Response", true), type("talk", "대화", "Conversations", true), type("speech", "담화", "Talks", true)] },
    { id: "blank", name: { ko: "단문 빈칸", en: "Incomplete sentences" }, where: { ko: "Part 5", en: "Part 5" }, types: [type("vocab", "어휘", "Vocabulary", true), type("form", "품사 자리", "Word forms", true), type("verb", "동사 형태", "Verb forms", true), type("link", "전치사·접속사", "Prepositions and conjunctions", true), type("other", "대명사·비교", "Pronouns and comparisons", true)] },
    { id: "reading", name: { ko: "장문", en: "Longer texts" }, where: { ko: "Part 6~7", en: "Parts 6–7" }, types: [type("text", "장문 빈칸", "Text completion", true), type("passage", "독해", "Reading comprehension", true)] },
  ],
  toefl: [
    { id: "reading", name: { ko: "읽기", en: "Reading" }, types: [type("words", "단어 완성", "Complete the words", true), type("daily", "생활 글", "Read in daily life", true), type("academic", "학술 지문", "Academic passage", true)] },
    { id: "listening", name: { ko: "듣기", en: "Listening" }, types: [type("reply", "응답 고르기", "Choose a response", true), type("talk", "대화", "Conversation", true), type("notice", "안내 방송", "Announcement", true), type("lecture", "강연", "Academic talk", true)] },
    { id: "writing", name: { ko: "쓰기", en: "Writing" }, types: [type("sentence", "문장 만들기", "Build a sentence", true), type("email", "이메일", "Write an email"), type("discussion", "학술 토론", "Academic discussion")] },
    { id: "speaking", name: { ko: "말하기", en: "Speaking" }, types: [type("repeat", "따라 말하기", "Listen and repeat"), type("interview", "인터뷰", "Take an interview")] },
  ],
};

/** 카드에 보일 문제 — 소리로 나오는 문제는 글이 없다(카드에는 유형과 [듣고 답하기]). */
export function lineOf(exam: ItemExam, item: ExamItem): string | undefined {
  if (isOrder(item)) return `${item.lead}\n${shuffled(item.words, rng(item.id)).join(" / ")}`;
  if (isWords(item)) return item.parts.map((part) => (typeof part === "string" ? part : part[0] + "_".repeat(part[1].length))).join("");
  const set = setOf(exam, item);
  if (!set) return item.text.replace("____", "______");
  if (set.audio) return undefined;
  const body = Array.isArray(set.body) ? set.body[0] : set.body;
  return [set.title, body?.replace(/\*+/g, "")].filter(Boolean).join("\n");
}

/** 끝 화면과 지난 결과의 한 줄 — 푼 뒤에만 보이므로 답을 채운 글. */
export function solvedLine(exam: ItemExam, item: ExamItem): string {
  if (!isChoice(item)) return item.text;
  if (!item.set) return filled(item);
  // 물음 글이 없는 것 — 사진 묘사와 장문 빈칸은 정답, 응답 고르기는 들은 말.
  const set = setOf(exam, item);
  return item.text || (!set?.image && set?.lines?.[0]?.[1]) || item.options[item.answer]!;
}

/** 문장 만들기 → 퀴즈와 같은 문제 화면. */
export const questionOf = (item: Order): QuizQuestion => ({ kind: "order", text: item.text, words: item.words, tiles: shuffled(item.words.map((_, at) => at), rng(item.id)), spaced: true, gloss: { en: "", ko: item.ko }, from: item.id, lead: item.lead });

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
  noteAllStudied([{ kind: "item", id: `${exam}:${id}`, at }]);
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

/** 다음 문제 — 같은 항목(point)은 하루에 하나, 오늘 안 물은 항목이 남아 있는 동안은 그것부터. 안 푼 것(유형을 돌아가며, 지문은 안 푼 첫 문제부터) → 마지막에 틀린 것 → 푼 지 오래된 것. */
export function pickItem(items: readonly ExamItem[], solved: readonly Solved[], typeId?: string, now = Date.now()): ExamItem | null {
  const mine = items.filter((item) => !typeId || item.type === typeId);
  const last = new Map(lastSolved(solved).map((one) => [one.id, one]));
  const fresh = mine.filter((item) => !last.has(item.id));
  const today = new Date(now).toDateString();
  const asked = new Set(items.filter((item) => item.point && last.has(item.id) && new Date(last.get(item.id)!.at).toDateString() === today).map((item) => item.point));
  const again = (item: ExamItem) => Number(Boolean(item.point) && asked.has(item.point));
  if (fresh.length) {
    const done = (type: string) => mine.filter((item) => item.type === type && last.has(item.id)).length;
    const group = (item: ExamItem) => (isChoice(item) && item.set) || item.id;
    // 정렬이 순서를 지켜서, 같은 지문에서는 앞 문제가 먼저 나온다.
    return [...fresh].sort((a, b) => again(a) - again(b) || done(a.type) - done(b.type) || hash(group(a)) - hash(group(b)))[0]!;
  }
  return [...mine].sort((a, b) => again(a) - again(b) || Number(last.get(a.id)!.right) - Number(last.get(b.id)!.right) || last.get(a.id)!.at - last.get(b.id)!.at)[0] ?? null;
}
