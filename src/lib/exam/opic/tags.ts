import { EN_LADDER } from "../../curriculum/stages/en.ts";
import { ENGLISH_CONSTRUCTIONS } from "../../learner/constructions.ts";
import type { ExamText } from "../kit.ts";

/**
 * 고친 곳에 다는 이름 — 설명 문장 대신 사전 주석(사용자 2026-12-31 "차라리 … 해당부분 사전 주석으로 달아줘").
 * 앱의 영어 문법 항목(learner/constructions.ts)이면 그 문법 한 장을 여는 열쇠가 있고, 그 밖은 정해진 이름 넷뿐이다.
 */
const PLAIN = {
  order: { ko: "어순", en: "Word order", hint: "words in the wrong place, questions included: Why he is not here?" },
  missing: { ko: "빠진 말", en: "Missing word", hint: "a verb, subject or object that has to be there" },
  extra: { ko: "필요 없는 말", en: "Extra word", hint: "a word that does not belong" },
  choice: { ko: "낱말 선택", en: "Word choice", hint: "a word that means something else, or a word from another language" },
} as const satisfies Record<string, ExamText & { hint: string }>;

export type FixTag = string;
const GRAMMAR = new Map(ENGLISH_CONSTRUCTIONS.map((one) => [one.id, one]));

export const isFixTag = (value: unknown): value is FixTag => typeof value === "string" && (value in PLAIN || GRAMMAR.has(value));

export const TAGS_FOR_PROMPT = [...ENGLISH_CONSTRUCTIONS.map(({ id, hint }) => ({ id, hint })), ...Object.entries(PLAIN).map(([id, { hint }]) => ({ id, hint }))].map(({ id, hint }) => `  ${id}: ${hint}`).join("\n");

/** 이름과, 사전에 있으면 문법 한 장을 여는 열쇠(openLesson). */
export function fixTag(id: FixTag): { name: ExamText; key: string | null } | null {
  if (id in PLAIN) return { name: PLAIN[id as keyof typeof PLAIN], key: null };
  const one = GRAMMAR.get(id);
  return one ? { name: one, key: grammarKey(id) } : null;
}

function grammarKey(id: string): string | null {
  for (const stage of EN_LADDER.stages) {
    const at = stage.grammar.findIndex((one) => one.constructionId === id);
    if (at >= 0) return `g|${stage.order}:${at}`;
  }
  return null;
}
