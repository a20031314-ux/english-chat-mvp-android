import { json } from "./analysis.ts";
import type { Verdict } from "./rules.ts";

/**
 * 규칙이 모르는 것만 AI에게 예/아니오로 — 답 교정(answerPrompt)과 한 번에 묻는다. 등급은 묻지 않는다.
 * 물은 것(asked)과 시제 후보(slips)는 규칙이 뽑아 넣고, AI는 고르기만 한다.
 */
export const VERDICT_PROMPT = `Also decide a few things about the answer. Add one more key to the JSON:
"checks":{"parts":[true],"on_topic":true,"paragraph":true,"slips":[true]}

- parts: one true or false for each entry of "asked", in the same order. True if the answer says something real about it, even briefly or with mistakes.
- on_topic: false only if the answer is about something else, or is a memorised speech that ignores what was asked.
- paragraph: true if the sentences build on each other around one idea, so that moving them around would break it. False if they are separate statements in a row, however long the answer is, or if the thread is lost.
- slips: one true or false for each entry of "maybe_slips", in the same order. True if the present tense there is a mistake because the speaker means a past event. False if the present is right: a general truth, a feeling now, retelling the story of a film or a book. [] if there are no entries.
Decide from what they said, not from how long it is. Do not give a grade.`;

const flags = (value: unknown, count: number): boolean[] | null =>
  Array.isArray(value) && value.length === count && value.every((entry) => typeof entry === "boolean") ? value : null;

/** 개수가 어긋나거나 빠진 답은 쓰지 않는다(null) — 짐작으로 채우면 등급이 바뀐다. */
export function parseVerdict(raw: string, asked: number, slips: number): Verdict | null {
  const checks = json(raw)?.checks;
  if (typeof checks !== "object" || checks === null) return null;
  const row = checks as Record<string, unknown>;
  const parts = flags(row.parts, asked);
  const mistakes = slips ? flags(row.slips, slips) : [];
  if (!parts || !mistakes || typeof row.on_topic !== "boolean" || typeof row.paragraph !== "boolean") return null;
  return { parts, onTopic: row.on_topic, paragraph: row.paragraph, slips: mistakes };
}
