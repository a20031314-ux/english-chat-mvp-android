import type { ExamText } from "../kit.ts";
import type { AdviceLine } from "./analysis.ts";
import { drillKindOf, type DrillKind } from "./drill.ts";

/**
 * 스크립트 공부 — 등급별 모범답안과 그 줄마다 다는 바꿔 쓸 문장, 그것으로 만든 내 스크립트(순수 모듈).
 * 자료는 study.json(scripts/opic-study/build.ts가 만듦, 앱에 들어 있다). 서버를 쓰는 것은 문장 화면의 말하기 확인·분석과, 고친 문장·한국어 밖 앱의 번역뿐. 내 스크립트 저장은 scripts.ts.
 */

/** 문장이 답에서 하는 일 — 답하는 순서대로. when은 바꿔 쓸 문장 앞에 붙는 상황. 시험 자료의 이름이라 문구 표가 아니라 여기에(kit.ts ExamText). */
export const STEPS: readonly (ExamText & { when: ExamText })[] = [
  { ko: "답 열기", en: "Opening", when: { ko: "답을 시작할 때", en: "To start your answer" } },
  { ko: "의견", en: "Opinion", when: { ko: "의견을 말할 때", en: "To give your opinion" } },
  { ko: "배경", en: "Background", when: { ko: "배경을 알려 줄 때", en: "To give some background" } },
  { ko: "묘사", en: "Description", when: { ko: "모습을 묘사할 때", en: "To describe what it looks like" } },
  { ko: "순서", en: "Order of events", when: { ko: "순서대로 말할 때", en: "To tell things in order" } },
  { ko: "사건", en: "What happened", when: { ko: "있었던 일을 말할 때", en: "To tell what happened" } },
  { ko: "문제 알리기", en: "Stating the problem", when: { ko: "문제를 알릴 때", en: "To say what the problem is" } },
  { ko: "묻기", en: "Asking", when: { ko: "물어볼 때", en: "To ask something" } },
  { ko: "대안 제시", en: "Suggesting options", when: { ko: "다른 방법을 제안할 때", en: "To suggest another way" } },
  { ko: "이유", en: "Reason", when: { ko: "이유를 말할 때", en: "To give a reason" } },
  { ko: "예시", en: "Example", when: { ko: "예를 들 때", en: "To give an example" } },
  { ko: "비교", en: "Comparison", when: { ko: "비교할 때", en: "To compare" } },
  { ko: "원인과 영향", en: "Cause and effect", when: { ko: "원인과 영향을 말할 때", en: "To explain cause and effect" } },
  { ko: "이득과 손해", en: "Gains and losses", when: { ko: "얻는 것과 잃는 것을 말할 때", en: "To weigh gains and losses" } },
  { ko: "인정하고 반박", en: "Conceding, then countering", when: { ko: "반대 의견을 인정하고 되받을 때", en: "To concede, then counter" } },
  { ko: "가정", en: "What if", when: { ko: "가정해서 말할 때", en: "To imagine a case" } },
  { ko: "단기와 장기", en: "Short and long term", when: { ko: "당장과 나중을 나눠 말할 때", en: "To separate now and later" } },
  { ko: "해석", en: "What it means", when: { ko: "무슨 뜻인지 풀어 말할 때", en: "To explain what it means" } },
  { ko: "전망", en: "Looking ahead", when: { ko: "앞일을 내다볼 때", en: "To look ahead" } },
  { ko: "바뀐 생각", en: "A changed view", when: { ko: "바뀐 생각을 말할 때", en: "To say how your view changed" } },
  { ko: "느낌", en: "Feeling", when: { ko: "느낌을 말할 때", en: "To say how you felt" } },
  { ko: "화제 전환", en: "Changing the subject", when: { ko: "화제를 바꿀 때", en: "To change the subject" } },
  { ko: "시간 벌기", en: "Buying time", when: { ko: "시간을 벌 때", en: "To buy time" } },
  { ko: "고쳐 말하기", en: "Rephrasing", when: { ko: "고쳐 말할 때", en: "To rephrase" } },
  { ko: "마무리", en: "Wrapping up", when: { ko: "마무리할 때", en: "To wrap up" } },
];

/** 답을 크게 나눈 넷 — 화면의 제목은 이것만, 이어지는 답(내 스크립트) 안의 자리. */
export const PARTS: readonly (ExamText & { steps: readonly number[] })[] = [
  { ko: "시작", en: "Start", steps: [0, 1, 6] },
  { ko: "이어 가기", en: "Keep going", steps: [2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 21] },
  { ko: "마무리", en: "Finish", steps: [18, 19, 20, 24] },
  { ko: "막힐 때", en: "Stuck", steps: [22, 23] },
];
export const partOf = (step: number | undefined): number => PARTS.findIndex((part) => step !== undefined && part.steps.includes(step));

/** 떠올릴 것(Model.asks)의 제목 — 한국어 앱에만 나온다. */
export const ASKS_TITLE = "답에 넣을 것";

/** 답이 막힐 때 쓰는 문장 — 어느 줄에도 붙지 않고 스크립트 아래에 따로. */
export const STUCK_STEPS: readonly number[] = [22, 23];

export type Pair = { en: string; ko: string };
/** {가/나/다} = 바꿔 끼울 자리. 영어와 한국어의 자리는 순서도 후보도 짝이 맞는다. */
export type Frame = Pair & { id: string; step: number; level: number; kinds: DrillKind[]; topic?: string };
export type ModelLine = { p: number; step: number; en: string; ko: string };
export type ModelAnswer = { grade: string; lines: ModelLine[]; frames: Pair[]; words: Pair[] };
/** 스크립트의 유형 — 골라 연습 유형 일곱과 자기소개. */
export type StudyKind = DrillKind | "intro";
export type Model = { id: string; kind: StudyKind; topic: string; question: string; /** 내 이야기로 바꿀 때 떠올릴 것(한국어). */ asks: string[]; answers: ModelAnswer[] };
export type Study = { frames: Frame[]; models: Model[] };

/** 자리 하나에 넣은 것 — 후보의 번호이거나 내가 쓴 말. */
export type Swap = number | string;
export type Piece = { text: string } | { slot: number; options: string[] };

/** 글자와 자리로 나눈다. */
export function pieces(line: string): Piece[] {
  let slot = 0;
  return line.split(/(\{[^{}]*\})/).filter(Boolean).map((part): Piece => (part[0] === "{" ? { slot: slot++, options: part.slice(1, -1).split("/") } : { text: part }));
}

/** 자리에 든 말. */
export function filled(options: readonly string[], swap: Swap | undefined): string {
  if (typeof swap === "string") return swap.trim() || options[0]!;
  return options[(swap ?? 0) % options.length]!;
}

export const fill = (line: string, swaps: readonly (Swap | undefined)[]): string => pieces(line).map((piece) => ("text" in piece ? piece.text : filled(piece.options, swaps[piece.slot]))).join("");

/** 그 줄 자리에서 대신 쓸 수 있는 문장 — 하는 일이 같은 것만. 유형 → 주제 → 난이도(답의 등급 0~2)가 가까운 것부터. */
export function framesFor(frames: readonly Frame[], line: { step: number; kind: StudyKind; topic?: string; level: number }): Frame[] {
  const far = (frame: Frame) => ((frame.kinds as readonly StudyKind[]).includes(line.kind) ? 0 : 100) + (frame.topic === line.topic && frame.topic ? 0 : frame.topic ? 20 : 10) + Math.abs(frame.level - line.level);
  return frames.filter((frame) => frame.step === line.step && far(frame) < 120).sort((a, b) => far(a) - far(b));
}

const wordsOf = (text: string): Set<string> => new Set(text.toLowerCase().match(/[a-z']+/g) ?? []);

/** 모범답안에 딸린 문장·표현을 그것이 쓰인 줄에 하나씩 단다 — 긴 낱말이 많이 겹치는 줄. */
export function attached(lines: readonly { en: string }[], pairs: readonly Pair[]): Pair[][] {
  const out: Pair[][] = lines.map(() => []);
  const sets = lines.map((line) => wordsOf(line.en));
  for (const pair of pairs) {
    const mine = [...wordsOf(pair.en)];
    const score = sets.map((set) => mine.reduce((sum, word) => sum + ([...set].some((one) => one === word || (word.length > 3 && one.startsWith(word))) ? word.length : 0), 0));
    const best = Math.max(...score);
    if (best) out[score.indexOf(best)]!.push(pair);
  }
  return out;
}

/** 어느 모범답안에서든 나온 표현 가운데 그 문장에 그대로 든 것. */
export function wordsIn(models: readonly Model[], en: string): Pair[] {
  const text = ` ${en.toLowerCase().replace(/[^a-z' ]+/g, " ").replace(/\s+/g, " ")} `;
  const found = new Map<string, Pair>();
  for (const model of models) for (const answer of model.answers) for (const word of answer.words) if (text.includes(` ${word.en.toLowerCase().replace(/[^a-z' ]+/g, " ").trim()} `)) found.set(word.en, word);
  return [...found.values()];
}

/** 이어 말하는 답에서 줄마다의 자리 — 첫 줄과 잇따르는 여는 말이 시작, 끝에 모인 맺는 말이 마무리, 나머지는 이어 가기. 가운데 낀 느낌은 마무리가 아니다. */
export function placesOf(lines: readonly ScriptLine[]): number[] {
  let start = 1;
  while (start < lines.length && partOf(lines[start]!.step) === 0) start += 1;
  let end = lines.length;
  while (end > start && partOf(lines[end - 1]!.step) === 2) end -= 1;
  return lines.map((_, index) => (index < start ? 0 : index < end ? 1 : 2));
}

/** 내 스크립트 한 줄 — ko는 모범답안 그대로인 줄의 해석, 고치면 뺀다. */
export type ScriptLine = { en: string; step?: number; ko?: string };
/** 추천 스크립트의 문장들을 내 스크립트 줄로 — 뜻은 한국어 앱에서만 남긴다(ScriptLine.ko). */
export const scriptLines = (lines: readonly AdviceLine[], locale: string): ScriptLine[] =>
  lines.map(({ en, step, meaning }) => ({ en, ...(step === undefined ? {} : { step }), ...(locale === "ko" && meaning ? { ko: meaning } : {}) }));
export type MyScript = { id: string; at: number; kind: StudyKind; topic?: string; question?: string; lines: ScriptLine[] };

/** 나올 수 있는 상황 하나 — 주제 × 유형, 롤플레이는 상황 × 유형, 자기소개. 표와 순서는 situations.json(scripts/opic-study/situations.ts가 만듦). */
export type Situation = { /** 시험 한 번에 나올 확률. */ share: number; /** 먼저 볼 것 0 · 다음 1 · 나머지 2. */ first: 0 | 1 | 2; /** 가장 자주 나오는 질문. */ ask: string };
export const situationOf = (questionId: string): string => `${questionId.split(":")[0]}:${drillKindOf(questionId) ?? "intro"}`;
