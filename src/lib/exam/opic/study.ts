import type { ExamText } from "../kit.ts";
import type { DrillKind } from "./drill.ts";

/**
 * 스크립트 공부 — 바꿔 끼우는 문장 틀, 등급별 모범답안, 그것으로 만든 내 스크립트(순수 모듈).
 * 자료는 study.json(scripts/opic-study/build.ts가 만듦, 앱에 들어 있어 서버도 AI도 쓰지 않는다). 내 스크립트 저장은 scripts.ts.
 */

/** 문장이 답에서 하는 일 — 답하는 순서대로. 시험 자료의 이름이라 문구 표가 아니라 여기에(kit.ts ExamText). */
export const STEPS: readonly ExamText[] = [
  { ko: "답 열기", en: "Opening" },
  { ko: "의견", en: "Opinion" },
  { ko: "배경", en: "Background" },
  { ko: "묘사", en: "Description" },
  { ko: "순서", en: "Order of events" },
  { ko: "사건", en: "What happened" },
  { ko: "문제 알리기", en: "Stating the problem" },
  { ko: "묻기", en: "Asking" },
  { ko: "대안 제시", en: "Suggesting options" },
  { ko: "이유", en: "Reason" },
  { ko: "예시", en: "Example" },
  { ko: "비교", en: "Comparison" },
  { ko: "원인과 영향", en: "Cause and effect" },
  { ko: "이득과 손해", en: "Gains and losses" },
  { ko: "인정하고 반박", en: "Conceding, then countering" },
  { ko: "가정", en: "What if" },
  { ko: "단기와 장기", en: "Short and long term" },
  { ko: "해석", en: "What it means" },
  { ko: "전망", en: "Looking ahead" },
  { ko: "바뀐 생각", en: "A changed view" },
  { ko: "느낌", en: "Feeling" },
  { ko: "화제 전환", en: "Changing the subject" },
  { ko: "시간 벌기", en: "Buying time" },
  { ko: "고쳐 말하기", en: "Rephrasing" },
  { ko: "마무리", en: "Wrapping up" },
];

/** 답을 크게 나눈 넷 — 화면의 제목은 이것만, 위의 이름은 문장마다 작게. pick은 골라 쓰는 문장 목록(문장 틀)의 제목, 이름은 이어지는 답(내 스크립트) 안의 자리. */
export const PARTS: readonly (ExamText & { pick: ExamText; steps: readonly number[] })[] = [
  { ko: "시작", en: "Start", pick: { ko: "시작할 때 쓰는 말", en: "Ways to start" }, steps: [0, 1, 6] },
  { ko: "이어 가기", en: "Keep going", pick: { ko: "이어 갈 때 쓰는 말", en: "Ways to keep going" }, steps: [2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 21] },
  { ko: "마무리", en: "Finish", pick: { ko: "마무리할 때 쓰는 말", en: "Ways to finish" }, steps: [18, 19, 20, 24] },
  { ko: "막힐 때", en: "Stuck", pick: { ko: "막힐 때 쓰는 말", en: "What to say when you get stuck" }, steps: [22, 23] },
];
export const partOf = (step: number | undefined): number => PARTS.findIndex((part) => step !== undefined && part.steps.includes(step));

/** 떠올릴 것(Model.asks)의 제목 — 한국어 앱에만 나온다. */
export const ASKS_TITLE = "답에 넣을 것";

/** 문장 틀의 난이도. */
export const FRAME_LEVELS: readonly ExamText[] = [
  { ko: "기초", en: "Basic" },
  { ko: "실전", en: "Test level" },
  { ko: "도전", en: "Harder" },
];

export type Pair = { en: string; ko: string };
/** {가/나/다} = 바꿔 끼울 자리. 영어와 한국어의 자리는 순서도 후보도 짝이 맞는다. */
export type Frame = Pair & { id: string; step: number; level: number; kinds: DrillKind[]; topic?: string };
export type ModelLine = { p: number; step: number; en: string };
export type ModelAnswer = { grade: string; lines: ModelLine[]; frames: Pair[]; words: Pair[] };
export type Model = { id: string; kind: DrillKind; topic: string; question: string; /** 내 이야기로 바꿀 때 떠올릴 것(한국어). */ asks: string[]; answers: ModelAnswer[] };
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

/** 한 유형의 문장 틀 — 답하는 순서로 묶는다. 같은 일을 하는 문장끼리, 어느 주제에나 쓰는 것이 먼저. */
export function framesFor(frames: readonly Frame[], kind: DrillKind, level: number): { part: number; frames: Frame[] }[] {
  const mine = frames.filter((frame) => frame.level === level && frame.kinds.includes(kind));
  return PARTS.map((one, part) => ({
    part,
    frames: mine.filter((frame) => one.steps.includes(frame.step)).sort((a, b) => a.step - b.step || Number(Boolean(a.topic)) - Number(Boolean(b.topic))),
  })).filter((group) => group.frames.length);
}

/** 이어 말하는 답에서 줄마다의 자리 — 첫 줄과 잇따르는 여는 말이 시작, 끝에 모인 맺는 말이 마무리, 나머지는 이어 가기. 가운데 낀 느낌은 마무리가 아니다. */
export function placesOf(lines: readonly ScriptLine[]): number[] {
  let start = 1;
  while (start < lines.length && partOf(lines[start]!.step) === 0) start += 1;
  let end = lines.length;
  while (end > start && partOf(lines[end - 1]!.step) === 2) end -= 1;
  return lines.map((_, index) => (index < start ? 0 : index < end ? 1 : 2));
}

/** 뼈대에 보일 실마리 — 첫 세 낱말. */
export const cueOf = (en: string): string => {
  const words = en.trim().split(/\s+/);
  return words.length > 3 ? `${words.slice(0, 3).join(" ")} …` : en.trim();
};

/** 내 스크립트 한 줄 — step은 줄마다 작게 보일 이름. */
export type ScriptLine = { en: string; step?: number };
export type MyScript = { id: string; at: number; kind: DrillKind; topic?: string; question?: string; lines: ScriptLine[] };
