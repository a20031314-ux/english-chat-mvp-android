import { countWords, isAnswered, quotedFrom, type Grade, type Heard, GRADES, EASY_TOP } from "./analysis.ts";
import type { Kind, Question } from "./question.ts";

/**
 * 오픽 규칙 채점 — 답 하나에서 셀 수 있는 것을 세고(examine), 계단(stepOf)과 예상 등급 범위(gradeOf)를 정한다(순수 모듈, 폰에서 돈다).
 *
 * 글만 보고는 모르는 것 — 물은 것에 답했나, 시제가 바뀐 것이 실수인가, 문단처럼 이어지나 — 은 AI에게 예/아니오로만 묻고(Verdict),
 * 위 두 계단은 그 "예"가 있어야 준다. 아직 화면에는 쓰지 않고 scripts/opic-score.mjs로 지금 방식(report)과 견준다.
 */

/** 0 낱말·짧은 말 · 1 문장 나열 · 2 문단의 뼈대 · 3 끝까지 이어지는 문단. */
export type Step = 0 | 1 | 2 | 3;

export type Facts = {
  answered: boolean;
  seconds: number;
  /** 분당 낱말 수. 5초가 안 되면 null. */
  pace: number | null;
  pauses: number | null;
  /** 되풀이한 말·질문을 따라 읽은 말·다른 답에서 이미 한 말을 뺀 낱말 수. */
  own: number;
  /** 서로 다른 낱말 수(own 안에서). */
  distinct: number;
  /** 뺀 말의 비율(0~1). */
  copied: number;
  /** 다른 문항에서 이미 한 문장. */
  shared: string[];
  sentences: number;
  /** 문장 하나의 평균 낱말 수. */
  sentenceLength: number;
  /** 두 문장을 하나로 묶는 말(when·although·관계절…)의 종류. */
  links: string[];
  past: number;
  present: number;
  /** 지난 일을 묻는 문항에서 현재로 말한 토막 — 실수인지는 AI가 본다. */
  slips: string[];
  /** 11번: 상대에게 물은 질문 수. */
  questions: number;
  /** 12번: 내놓은 방법으로 보이는 말의 수. */
  offers: number;
  /** 받아쓰기가 확신하지 못한 낱말의 비율. */
  unsure: number;
};

/** AI가 답하는 예/아니오. */
export type Verdict = {
  /** 물은 것(askedParts)마다 답했나. */
  parts: boolean[];
  /** 질문과 이어지는 답인가(외운 다른 이야기가 아닌가). */
  onTopic: boolean;
  /** 앞뒤가 문단으로 이어지나. */
  paragraph: boolean;
  /** slips 가운데 정말 실수인 것. */
  slips: boolean[];
};

const words = (text: string) => text.toLowerCase().replace(/[’`]/g, "'").match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? [];
const sentencesOf = (text: string) => text.split(/(?<=[.?!])\s+/).filter((part) => countWords(part) > 0);
const FILLER = new Set(["um", "uh", "umm", "uhm", "hmm", "ah", "er", "erm", "mm"]);

const IRREGULAR_PAST =
  "was were had did went came got took made said saw thought told felt found gave left kept knew ran sat stood heard brought bought ate drank met paid slept spoke spent wrote became began broke chose drove fell forgot grew held lost sold sent wore won built caught swam sang taught flew rode threw woke hid blew understood wasn't weren't didn't hadn't couldn't wouldn't could would";
const PAST = new Set(IRREGULAR_PAST.split(" "));
/** -ed로 끝나지만 상태를 말하는 말 — 지난 일로 세지 않는다. */
const NOT_PAST = new Set("need speed seed feed bed red tired bored excited interested crowded used surprised relaxed worried married stressed embarrassed disappointed scared indeed hundred".split(" "));
const isPast = (word: string) => PAST.has(word) || (word.length > 4 && word.endsWith("ed") && !NOT_PAST.has(word));

const BASE =
  "go come get take make say see tell feel find give leave keep know run sit stand hear bring buy eat drink meet pay sleep speak spend write become begin break choose drive fall forget lose sell send wear win build catch swim sing teach fly ride want need like love hate enjoy play work live look watch listen talk call ask help try start stop finish use visit stay arrive wait walk order cook clean happen turn open close move learn study change decide plan look plays";
const BASES = new Set(BASE.split(" "));
const isBase = (word: string) => BASES.has(word) || (word.endsWith("s") && (BASES.has(word.slice(0, -1)) || BASES.has(word.slice(0, -2))));
const BE_NOW = new Set("am is are i'm it's he's she's they're we're you're there's that's isn't aren't don't doesn't has haven't hasn't".split(" "));
const SUBJECT = new Set("i we they he she it you".split(" "));
const BETWEEN = new Set("also always usually just really never often sometimes still then even only".split(" "));
/** 지금·늘 하는 일이거나 말하는 사람의 생각이라, 지난 이야기 안에서도 현재가 맞는 토막. */
const NOW = /\b(?:now|nowadays|today|these days|still|always|every time|whenever|usually|since then|after that i always|i (?:think|guess|remember|know|mean|believe|hope|miss|love|like)|you know)\b/;

const LINKS = "when while after before although though because since unless until if whenever where once which who whose even instead except".split(" ");

/** 앞에 한 말과 다섯 낱말이 그대로 겹치는 자리를 표시한다. */
function copies(own: readonly string[], sources: readonly (readonly string[])[]): boolean[] {
  const size = 5;
  const marked = own.map(() => false);
  const seen = new Set(sources.flatMap((source) => source.slice(size - 1).map((_, at) => source.slice(at, at + size).join(" "))));
  for (let at = 0; at + size <= own.length; at += 1) {
    const gram = own.slice(at, at + size).join(" ");
    if (seen.has(gram)) marked.fill(true, at, at + size);
    else seen.add(gram);
  }
  return marked;
}

/** 현재로 말한 토막인가 — 주어 뒤의 동사만 본다. */
function verbsIn(clause: string): { past: number; present: number } {
  const list = words(clause);
  let past = 0;
  let present = 0;
  list.forEach((word, at) => {
    if (isPast(word)) past += 1;
    else if (BE_NOW.has(word)) present += 1;
    else if (isBase(word)) {
      let before = at - 1;
      while (before >= 0 && BETWEEN.has(list[before]!)) before -= 1;
      const after = list[at + 1] ?? "";
      const named = before >= 1 && (list[before - 1] === "my" || list[before - 2] === "my") && !SUBJECT.has(list[before]!) && /^(?:the|a|an|me|him|her|us|them|it|this|to|my|very|a)$/.test(after);
      if (before >= 0 && (SUBJECT.has(list[before]!) || named)) present += 1;
    }
  });
  return { past, present };
}

const clausesOf = (sentence: string) => sentence.split(/,\s*|\s+(?=(?:and|but|so|because)\s)/).filter((part) => countWords(part) > 1);

const OFFERS =
  /\b(?:(?:can|could|may|shall|should) (?:i|we|you)|would (?:it|you|that)|is it possible|is there (?:another|any|a)|if (?:that|it|this|you|not)|or (?:maybe|i|we|you|else|can|could)|how about|what about|what if|another (?:option|way|idea|day|time)|instead|i(?:'d| would) (?:like|rather|prefer|be happy)|let's|maybe (?:i|we|you))\b/;

export function examine(question: Question, heard: Heard | null, earlier: readonly string[] = []): Facts {
  const text = heard?.text ?? "";
  const spoken = words(text).filter((word) => !FILLER.has(word));
  const copied = copies(spoken, [words(question.text), ...earlier.map((answer) => words(answer).filter((word) => !FILLER.has(word)))]);
  const kept = spoken.filter((_, at) => !copied[at]);
  const sentences = sentencesOf(text);
  const pastTask = question.kind === "past";
  const slips: string[] = [];
  let past = 0;
  let present = 0;
  sentences.forEach((sentence, at) => {
    for (const clause of clausesOf(sentence)) {
      const verbs = verbsIn(clause);
      past += verbs.past;
      present += verbs.present;
      // 첫 문장("There is a song…")과 지금 이야기로 돌아온 토막은 빼고.
      if (pastTask && at > 0 && verbs.present && !verbs.past && !NOW.test(clause.toLowerCase())) slips.push(clause.replace(/[.?!,]+$/, ""));
    }
  });
  const seconds = heard?.seconds ?? 0;
  return {
    answered: isAnswered(heard),
    seconds,
    pace: seconds >= 5 ? Math.round((spoken.length / seconds) * 60) : null,
    pauses: heard?.pauses ?? null,
    own: kept.length,
    distinct: new Set(kept).size,
    copied: spoken.length ? 1 - kept.length / spoken.length : 0,
    shared: sentences.filter((sentence) => countWords(sentence) >= 5 && earlier.some((answer) => quotedFrom(sentence, answer))),
    sentences: sentences.length,
    sentenceLength: sentences.length ? spoken.length / sentences.length : 0,
    links: LINKS.filter((link) => kept.includes(link)),
    past,
    present,
    slips: slips.slice(0, 6),
    questions: sentences.filter((sentence) => sentence.trim().endsWith("?") && countWords(sentence) >= 3).length,
    offers: sentences.flatMap(clausesOf).filter((clause) => OFFERS.test(clause.toLowerCase())).length,
    unsure: spoken.length ? (heard?.unsure.length ?? 0) / spoken.length : 0,
  };
}

const THEN_AND_NOW = /\b(?:changed?|used to|grew up|when you were|in the past|since|years ago|then)\b/i;

/** 계단마다 넘어야 하는 양 — [넘을 수도 있음, 분명히 넘음]. 전화로 말하는 문항(solve)은 말이 짧아 0.7배로 본다. */
const BARS = {
  1: { own: [10, 25], distinct: [8, 18], sentences: [2, 3] },
  2: { own: [60, 90], distinct: [42, 58], sentences: [3, 4] },
  3: { own: [100, 130], distinct: [68, 88], sentences: [4, 5] },
} as const;

/** 실수로 본 시제 바뀜의 비율. verdict가 없으면 후보를 다 실수로 보거나(firm) 하나도 안 본다. */
function slipShare(facts: Facts, verdict: Verdict | null, firm: boolean): number {
  const slips = verdict ? facts.slips.filter((_, at) => verdict.slips[at]).length : firm ? facts.slips.length : 0;
  return slips / Math.max(1, facts.past + slips);
}

/** 답 하나의 계단. firm = 분명히 넘은 것만(낮은 쪽), 아니면 넘었을 수도 있는 것까지(높은 쪽). */
export function stepOf(question: Question, facts: Facts, verdict: Verdict | null, firm: boolean): Step {
  if (!facts.answered || verdict?.onTopic === false) return 0;
  const at = firm ? 1 : 0;
  if (question.kind === "ask") {
    // 질문하기는 문장으로 묻는 힘까지만 보여 준다 — 문단 계단은 주지 않는다.
    return facts.questions >= (firm ? 3 : 2) && facts.own >= BARS[1].own[at] ? 1 : facts.questions && !firm ? 1 : 0;
  }
  const scale = question.kind === "solve" ? 0.7 : 1;
  const reaches = (step: 1 | 2 | 3) =>
    facts.own >= BARS[step].own[at] * (step === 1 ? 1 : scale) && facts.distinct >= BARS[step].distinct[at] * (step === 1 ? 1 : scale) && facts.sentences >= BARS[step].sentences[at];
  if (!reaches(1)) return 0;

  let top: Step = 3;
  const cap = (step: Step) => (top = Math.min(top, step) as Step);
  if (facts.sentenceLength < 9 || !facts.links.length && facts.sentenceLength < 11) cap(1);
  if (question.kind === "past") {
    const share = slipShare(facts, verdict, firm);
    if (facts.past < 3 || share > 0.34) cap(1);
    else if (share > 0.15) cap(2);
  }
  if (question.kind === "compare" && THEN_AND_NOW.test(question.text) && (facts.past < 2 || facts.present < 2)) cap(1);
  if (question.kind === "solve") cap(facts.offers >= 2 ? 3 : facts.offers ? 2 : 1);
  if (verdict) {
    const done = verdict.parts.filter(Boolean).length;
    if (!verdict.paragraph || done * 2 < verdict.parts.length) cap(1);
    else if (done < verdict.parts.length) cap(2);
  } else if (firm) cap(1);
  if (top >= 3 && reaches(3)) return 3;
  return top >= 2 && reaches(2) ? 2 : 1;
}

/** 시험 전체에서 고르게 해내는지 볼 때 나누는 네 가지 일. */
const DUTY: Partial<Record<Kind, "describe" | "past" | "compare" | "solve">> = {
  describe: "describe", routine: "describe", past: "past", compare: "compare", issue: "compare", solve: "solve",
};

function gradeFrom(rows: readonly { kind: Kind; step: Step; own: number }[]): Grade {
  const scored = rows.filter((row) => row.kind !== "intro");
  const upper = scored.filter((row) => DUTY[row.kind]);
  const share = (list: readonly { step: Step }[], step: Step) => (list.length ? list.filter((row) => row.step >= step).length / list.length : 0);
  /** 네 가지 일마다 절반은 이 계단인가 — 잘한 답 몇 개로는 못 올라간다. */
  const even = (step: Step) => [...new Set(upper.map((row) => DUTY[row.kind]))].every((duty) => share(upper.filter((row) => DUTY[row.kind] === duty), step) >= 0.5);
  if (share(upper, 3) >= 0.8 && even(3)) return "AL";
  if (share(upper, 2) >= 0.75 && even(2)) return "IH";
  if (share(upper, 2) >= 0.4) return "IM3";
  const speaking = scored.filter((row) => row.step >= 1 && row.kind !== "ask");
  const usual = speaking.reduce((sum, row) => sum + row.own, 0) / Math.max(1, speaking.length);
  const said = share(scored, 1);
  if (said >= 0.85 && usual >= 38) return "IM2";
  if (said >= 0.7 && usual >= 22) return "IM1";
  if (said >= 0.5) return "IL";
  if (said >= 0.2) return "NH";
  return scored.some((row) => row.own > 0) ? "NM" : "NL";
}

export type Scored = { question: Question; facts: Facts; verdict: Verdict | null };
export type Doubt = "border" | "conflict" | "unsure" | "shared";
export type Outcome = {
  low: Grade;
  high: Grade;
  steps: { firm: Step; possible: Step }[];
  /** 규칙과 예/아니오로 갈리지 않은 까닭 — 있으면 again의 문항만 다시 본다(셋까지). */
  doubts: Doubt[];
  again: number[];
};

/** 문항들을 함께 본 예상 등급 범위. 문항 하나만 연습한 것에는 쓰지 않는다. */
export function gradeOf(list: readonly Scored[], easy = false): Outcome {
  const steps = list.map(({ question, facts, verdict }) => ({ firm: stepOf(question, facts, verdict, true), possible: stepOf(question, facts, verdict, false) }));
  const grade = (side: "firm" | "possible") => GRADES.indexOf(gradeFrom(list.map((row, at) => ({ kind: row.question.kind, step: steps[at]![side], own: row.facts.own }))));
  let low = grade("firm");
  let high = Math.max(low, grade("possible"));
  if (easy) {
    high = Math.min(high, GRADES.indexOf(EASY_TOP));
    low = Math.min(low, high);
  }
  const doubts = new Set<Doubt>();
  const again = new Map<number, number>();
  const doubt = (at: number, why: Doubt, weight: number) => {
    doubts.add(why);
    again.set(at, (again.get(at) ?? 0) + weight);
  };
  const upper = GRADES.indexOf("IH");
  const onBorder = low !== high && high >= upper;
  list.forEach(({ question, facts, verdict }, at) => {
    if (!facts.answered || question.kind === "intro") return;
    const step = steps[at]!;
    if (onBorder && step.firm !== step.possible && step.possible >= 2) doubt(at, "border", step.possible - step.firm);
    if (verdict && facts.own >= 90 && (!verdict.onTopic || !verdict.paragraph)) doubt(at, "conflict", 3);
    if (facts.unsure > 0.15) doubt(at, "unsure", 1);
    if (facts.shared.length >= 2) doubt(at, "shared", 2);
  });
  // 예/아니오를 다 받았으면 셋까지로 좁힌다. 아직이면 규칙만으로 어디까지 갈리는지 그대로 둔다.
  if (high - low > 2 && list.every((row) => row.verdict || !row.facts.answered)) {
    low = Math.floor((low + high) / 2) - 1;
    high = low + 2;
  }
  return {
    low: GRADES[low]!,
    high: GRADES[high]!,
    steps,
    doubts: [...doubts],
    again: [...again].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 3).map(([at]) => at).sort((a, b) => a - b),
  };
}
