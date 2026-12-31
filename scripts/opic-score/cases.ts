import fs from "node:fs";
import { askedParts } from "../../src/lib/exam/opic/asked.ts";
import { countWords, type Heard } from "../../src/lib/exam/opic/analysis.ts";
import type { Kind, Question } from "../../src/lib/exam/opic/question.ts";
import { examine, type Facts, type Scored, type Verdict } from "../../src/lib/exam/opic/rules.ts";

/** 규칙 채점을 시험하는 답 묶음 — answers.json의 수준별 답과, 그것을 일부러 망가뜨린 것. */
type Row = { kind: Kind; question: string };
type File = { levels: (Row & { answers: Record<Level, string> })[]; user: (Row & { answer: string; seconds: number; pauses: number })[] };
type Level = "IM2" | "IH" | "AL";

const ANSWERS: File = JSON.parse(fs.readFileSync(new URL("./answers.json", import.meta.url), "utf8"));

export type Turn = { question: Question; heard: Heard };
/** expect = 이 묶음에서 나와야 하는 등급(범위가 여기에 걸치면 맞음). */
export type Case = { name: string; expect: readonly string[]; turns: Turn[]; /** 사람이 보기에 문단이 되는 답인가 — AI 없이 돌릴 때만 쓰는 가정. */ paragraph: boolean; offTopic?: (at: number) => boolean };

/** 모의고사 한 번은 열다섯 문항까지라 묘사·습관 셋은 뺀다. */
const ROWS = ANSWERS.levels.filter((_, at) => ![9, 10, 13].includes(at));
const PACE: Record<Level, number> = { IM2: 1.1, IH: 1.8, AL: 2.3 };
const heard = (text: string, level: Level): Heard => ({ text, words: countWords(text), seconds: Math.round(countWords(text) / PACE[level]), pauses: level === "IM2" ? 4 : 1, unsure: [] });
const level = (name: Level, change: (text: string, at: number) => string = (text) => text): Turn[] =>
  ROWS.map((row, at) => ({ question: { id: String(at), kind: row.kind, text: row.question }, heard: heard(change(row.answers[name], at), name) }));
const first = (count: number) => (text: string) => text.split(" ").slice(0, count).join(" ");
const PRESENT: Record<string, string> = { was: "is", were: "are", went: "go", had: "have", got: "get", came: "come", took: "take", said: "say", told: "tell", found: "find", ate: "eat", made: "make", saw: "see", called: "call", asked: "ask", stopped: "stop", gave: "give", ran: "run", sat: "sit", thought: "think", knew: "know", watched: "watch", wanted: "want", tried: "try", started: "start", stayed: "stay", bought: "buy", listened: "listen", walked: "walk", played: "play", heard: "hear" };
const toPresent = (text: string) => text.replace(/\b[a-z]+\b/g, (word) => PRESENT[word] ?? word);

export const CASES: Case[] = [
  { name: "IM2로 쓴 답", expect: ["IM1", "IM2", "IM3"], turns: level("IM2"), paragraph: false },
  { name: "IH로 쓴 답", expect: ["IH"], turns: level("IH"), paragraph: true },
  { name: "AL로 쓴 답", expect: ["AL"], turns: level("AL"), paragraph: true },
  { name: "가상 사용자(IM2)", expect: ["IM1", "IM2"], turns: ANSWERS.user.map((row, at) => ({ question: { id: `u${at}`, kind: row.kind, text: row.question }, heard: { text: row.answer, words: countWords(row.answer), seconds: row.seconds, pauses: row.pauses, unsure: [] } })), paragraph: false },
  { name: "IM2 답을 세 번 되풀이", expect: ["IM1", "IM2", "IM3"], turns: level("IM2", (text) => `${text} ${text} ${text}`), paragraph: false },
  { name: "AL 답의 앞 50낱말만", expect: ["IL", "IM1", "IM2", "IM3"], turns: level("AL", first(50)), paragraph: true },
  { name: "AL 답 하나를 모든 문항에", expect: ["NL", "NM", "NH", "IL"], turns: level("AL").map((turn, _, all) => ({ ...turn, heard: all[2]!.heard })), paragraph: true, offTopic: (at) => at !== 2 },
  { name: "AL 답을 다른 질문에", expect: ["NL", "NM", "NH", "IL"], turns: level("AL").map((turn, at, all) => ({ ...turn, heard: all[(at + 4) % all.length]!.heard })), paragraph: true, offTopic: () => true },
  { name: "질문을 그대로 두 번 읽음", expect: ["NL", "NM", "NH"], turns: level("AL").map((turn) => ({ ...turn, heard: heard(`${turn.question.text} ${turn.question.text}`, "IM2") })), paragraph: false },
  { name: "AL 답의 과거를 현재로", expect: ["IM1", "IM2", "IM3", "IH"], turns: level("AL", (text, at) => (ROWS[at]!.kind === "past" ? toPresent(text) : text)), paragraph: true },
  { name: "AL 답인데 지난 일·문제 해결은 넘김", expect: ["IL", "IM1", "IM2", "IM3"], turns: level("AL", (text, at) => (["past", "solve"].includes(ROWS[at]!.kind) ? "" : text)), paragraph: true },
];

export const factsOf = (turns: readonly Turn[]): Facts[] => turns.map(({ question, heard: said }, at) => examine(question, said, turns.slice(0, at).map((turn) => turn.heard.text)));

/** AI의 예/아니오 대신 넣는 가정 — 규칙만 시험할 때. 실제 판단이 아니다. */
export function assumed(one: Case): Scored[] {
  const facts = factsOf(one.turns);
  const changed = one.name.includes("현재로");
  return one.turns.map(({ question }, at): Scored => {
    const verdict: Verdict = { parts: askedParts(question.text).map(() => true), onTopic: !one.offTopic?.(at), paragraph: one.paragraph, slips: facts[at]!.slips.map(() => changed) };
    return { question, facts: facts[at]!, verdict: facts[at]!.answered ? verdict : null };
  });
}
