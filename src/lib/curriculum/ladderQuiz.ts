/**
 * 사다리 칸 → 문제(퀴즈 다시 짜기 4단계, ladder.ts). 순수.
 *   문법(넣어 둔 문제 PreparedItem — turnFresh로 고른 문장): 1 고르기(맞는 꼴 · 문맥 · 대답 고르기 · 틀린 문장 — 문제은행 고르기 재료가 있으면 차례로)
 *     · 2 빈칸 쓰기(뜻 먼저) · 3 틀린 곳(spot-errors)
 *   표현(카드): 1 뜻 고르기(cardQuiz hide) · 2 빈칸 쓰기(cardQuiz show) — 표현 틀린 곳 데이터가 없어 2에서 끝
 */
import { cardQuiz, formChoice, rng, shuffled, type QuizQuestion } from "./quiz.ts";
import { chooseFromPrepared, meaningFirst, type PreparedItem } from "./preparedQuiz.ts";
import { spotCells, type SpotItem } from "./spotErrors.ts";
import { askRung, type Rung } from "./ladder.ts";
import { isSpaceless } from "../wordSegments.ts";

/** 바른 줄: 틀린 칸을 칸 위치로 되돌림 — 칸을 줄에서 차례로 찾아 그 자리만(같은 글자가 앞에 있어도, 문장부호·띄어쓰기는 그대로). */
export function fixedLine(line: string, cells: readonly string[], at: number, wrong: string, right: string): string {
  let cursor = 0;
  for (let i = 0; i < cells.length; i += 1) {
    const found = line.indexOf(cells[i]!, cursor);
    if (found < 0) return line;
    if (i === at) {
      const cell = cells[i]!;
      return line.slice(0, found) + cell.replace(wrong, right) + line.slice(found + cell.length);
    }
    cursor = found + cells[i]!.length;
  }
  return line;
}

export type SpotBox = { i: number; left: number; top: number; right: number; bottom: number };

/**
 * 손가락 좌표가 어느 밑줄 낱말인지.
 * 칸 안이면 그 낱말(겹치면 중심에 더 가까운 쪽). 칸을 살짝 벗어난 곳만 여유를 둔다.
 * 화면의 클릭 대상은 짧은 앞 낱말(to)이 다음 낱말(seeing)을 가져갈 수 있어, 좌표로 다시 정한다.
 */
export function spotWordAt(boxes: readonly SpotBox[], x: number, y: number): number | null {
  const hit = (box: SpotBox, slopX: number, slopY: number) => x >= box.left - slopX && x <= box.right + slopX && y >= box.top - slopY && y <= box.bottom + slopY;
  const score = (box: SpotBox) => Math.hypot(x - (box.left + box.right) / 2, y - (box.top + box.bottom) / 2);
  const strict = boxes.filter((box) => hit(box, 0, 8));
  const pool = strict.length ? strict : boxes.filter((box) => hit(box, 4, 12));
  if (!pool.length) return null;
  return pool.reduce((best, box) => (score(box) < score(best) ? box : best)).i;
}

/** 선지(밑줄) 칸: 틀린 칸들 + 다른 칸(단서 칸·글자 없는 칸 빼고)으로 다섯, 글 차례로. seed로 고정. */
export function pickCells(cells: readonly string[], errors: readonly number[], clue: readonly number[], seed: string, n = 5): number[] {
  const letters = (cell: string) => [...cell.replace(/[\p{P}\p{S}\s]/gu, "")].length;
  const cjk = (cell: string) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(cell);
  const pool = cells.map((cell, i) => i).filter((i) => !errors.includes(i) && !clue.includes(i) && letters(cells[i]!) >= (cjk(cells[i]!) ? 1 : 2));
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const shuffled = pool.map((i) => ({ i, r: (h = Math.imul(h ^ (h >>> 15) ^ i, 2246822507) >>> 0) })).sort((a, b) => a.r - b.r).map((one) => one.i);
  const need = Math.max(0, n - errors.length);
  // 틀린 곳이 하나면 그 번호가 몇 번째일지도 고르게(문단 끝 문장에 있어도 늘 ⑤가 되지 않게).
  if (errors.length === 1) {
    const at = errors[0]!;
    const before = shuffled.filter((i) => i < at);
    const after = shuffled.filter((i) => i > at);
    let want = h % (need + 1);
    want = Math.min(want, before.length);
    want = Math.max(want, need - after.length);
    const others = [...before.slice(0, Math.max(0, want)), ...after.slice(0, need - Math.max(0, want))];
    return [...errors, ...others].sort((a, b) => a - b);
  }
  return [...errors, ...shuffled.slice(0, need)].sort((a, b) => a - b);
}

/** 틀린 곳 문항(한 문장) → 퀴즈 spot 문제. numbered = 선지(밑줄)(게이지 아래쪽·가운데). */
/** first = 해석을 먼저(preparedQuiz.ts meaningFirst — 3단계부터는 꼴 틀림도 답한 뒤에). 뜻 틀림은 늘 답한 뒤에. */
export function spotQuestion(item: SpotItem, language: string, key: string, numbered = false, first = true): QuizQuestion | null {
  const err = item.errors[0];
  const line = item.lines[0];
  if (!err || !line || item.lines.length !== 1) return null;
  const words = spotCells(line, language);
  const cell = words[err.at];
  if (!cell) return null;
  const right = fixedLine(line, words, err.at, err.wrong, err.right);
  if (right === line) return null;
  return {
    kind: "spot",
    text: line,
    right,
    words,
    bad: [err.at],
    want: err.right,
    gloss: { en: item.gloss.en, ko: item.gloss.ko },
    note: "",
    why: { en: err.why.en, ko: err.why.ko },
    from: key,
    hasError: true,
    ...(err.type === "meaning" || !first ? { glossAfter: true as const } : {}),
    ...(item.lead ? { lead: item.lead } : {}),
    ...(numbered ? { picks: pickCells(words, [err.at], item.clue ?? [], item.id) } : {}),
  };
}

/** 문단 문항(story-errors P1~P4) → 퀴즈 spots 문제. P1·P2 선지(밑줄), P4는 틀린 곳 수를 안 보임. */
export function paragraphQuestion(item: SpotItem, language: string, first = true): QuizQuestion | null {
  const lineCells = item.lines.map((line) => spotCells(line, language));
  const offsets: number[] = [];
  let total = 0;
  for (const cells of lineCells) {
    offsets.push(total);
    total += cells.length;
  }
  const words = lineCells.flat();
  const errors = item.errors.map((err) => ({ key: err.g ?? (err.w ? `w|${err.w}` : `g|${item.stage}:0`), bad: [offsets[err.line]! + err.at], want: err.right, near: [] as string[], wrong: err.wrong, why: { en: err.why.en, ko: err.why.ko } }));
  if (errors.some((err) => !words[err.bad[0]!])) return null;
  const fixed = item.lines.map((line, li) => {
    let out = line;
    for (const err of item.errors.filter((one) => one.line === li)) out = fixedLine(out, lineCells[li]!, err.at, err.wrong, err.right);
    return out;
  });
  const spaced = item.lines.some((line) => /\s/.test(line));
  const numbered = item.shape === "P1" || item.shape === "P2";
  return {
    kind: "spots",
    text: item.lines.join(spaced ? " " : ""),
    right: fixed.join(spaced ? " " : ""),
    words,
    errors,
    gloss: { en: item.gloss.en, ko: item.gloss.ko },
    from: errors[0]!.key,
    ...(numbered ? { picks: pickCells(words, errors.map((err) => err.bad[0]!), [], item.id) } : {}),
    ...(item.shape === "P4" ? { hideCount: true as const } : {}),
    ...(!first || item.errors.some((err) => err.type === "meaning") ? { glossAfter: true as const } : {}),
  };
}

/**
 * 고르기의 다른 모양(문제은행이 만들어 판정한 것, server/qbank.ts makeGrammar — 사용자 2026-11-24 "좀 더 헷갈리는 선지나 또 다른 유형으로"):
 *   c 문맥 고르기 — 앞 줄 하나가 답을 정함 · m 대답 고르기 — 상대 말에 이어 꼴만 다른 두 대답 중 맞는 것(사용자 2026-11-25 "대화 상황에서 내 발화를 선택하는 형태")
 *   · x 틀린 문장 — 넷 중 틀린 하나. gloss·themGloss·why는 앱 언어(없으면 그 모양은 안 냄).
 */
export type ChoiceVariant =
  | { v: "c"; lead: string; line: string; before: string; after: string; answer: string; options: string[]; gloss: string; why: string }
  | { v: "m"; them: string; themGloss: string; right: string; wrong: string; why: string }
  | { v: "x"; wrong: string; rights: string[]; why: string; /** 고친 문장(답한 뒤 틀린 자리만 지우고 바꿔 보임). */ fixed?: string };

/** 고르기 모양 하나 → 문제. seed로 보기 차례 고정. 순수. */
export function choiceQuestion(variant: ChoiceVariant, key: string, seed: string): QuizQuestion | null {
  if (variant.v === "c") {
    const base = chooseFromPrepared({ key, kind: "grammar", stage: 1, gloss: variant.gloss, before: variant.before, after: variant.after, answer: variant.answer, options: variant.options, line: variant.line, why: variant.why }, false);
    return base && base.kind === "choose" ? { ...base, lead: variant.lead } : null;
  }
  const lines = variant.v === "m" ? [variant.right, variant.wrong] : [variant.wrong, ...variant.rights.slice(0, 3)];
  if (lines.length < 2 || lines.some((line) => !line.trim()) || new Set(lines).size !== lines.length) return null;
  const order = shuffled(lines.map((_, i) => i), rng(`${key}|${seed}|${lines[0]}`));
  if (variant.v === "m") {
    return { kind: "reply", them: variant.them, themGloss: { en: "", raw: variant.themGloss }, text: variant.right, options: order.map((i) => lines[i]!), answer: order.indexOf(0), gloss: { en: "" }, from: key, shown: true, why: variant.why };
  }
  return { kind: "pick", text: variant.wrong, lines: order.map((i) => lines[i]!), answer: order.indexOf(0), why: variant.why, from: key, ...(variant.fixed ? { fixed: variant.fixed } : {}) };
}

/** 문법 칸 하나 → 낼 칸과 문제. spot = 그 칸의 틀린 곳 문항(최근에 안 낸 것 하나, 없으면 null). choices = 고르기의 다른 모양(turn으로 차례). 끝났으면 null. */
export function grammarAsk(item: PreparedItem, current: number, spot: SpotItem | null, language: string, how: { cue?: "len" | "none"; numbered?: boolean; stage?: number; choices?: readonly ChoiceVariant[]; turn?: number; /** 게이지 −2~+2 — 고르기 모양: 내리면 맞는 꼴만, 올리면 다른 모양만(+2는 대답 고르기·틀린 문장만). */ level?: number } = {}): { rung: Rung; question: QuizQuestion } | null {
  // 해석: 1~2단계는 늘, 3단계부터는 해석 없이 답이 갈리는 문장만 먼저(4칸 문장 만들기는 해석이 곧 문제라 늘).
  const first = meaningFirst(how.stage ?? 1, item);
  const spotQ = spot ? spotQuestion(spot, language, item.key, how.numbered, first) : null;
  const rung = askRung(current, (one) => one !== 3 || Boolean(spotQ));
  if (!rung) return null;
  let question: QuizQuestion | null = null;
  if (rung === 1) {
    // 보통 고르기와 다른 모양을 차례로(그 칸이 나온 횟수 turn) — 다른 모양이 안 되면 보통 고르기.
    const level = how.level ?? 0;
    const all = level < 0 ? [] : how.choices ?? [];
    const hard = level >= 2 ? all.filter((one) => one.v !== "c") : all;
    const choices = hard.length ? hard : all;
    const turn = Math.floor(how.turn ?? 0);
    // 0은 맞는 꼴도 차례에 넣고, 올리면 다른 모양만 돌림(없으면 맞는 꼴).
    const plain = level > 0 ? 0 : 1;
    const at = choices.length ? turn % (choices.length + plain) : -1;
    const pick = at >= plain ? choices[at - plain] : undefined;
    // 보기가 서로 다른 낱말(so/because/but)이면 뜻 줄이 곧 답 — 단계와 상관없이 답한 뒤에(뜻 없이는 갈리지 않는 칸만 needsMeaning, 체감 점검 2026-11-27 easy-leak "-아서 = because").
    // 띄어쓰기 없는 말(です/ます/だ)은 낱말 나눔으로 꼴인지 가를 수 없어 그대로.
    const leaks = !item.needsMeaning && !isSpaceless(item.line) && !formChoice(item.options, item.options.indexOf(item.answer), language);
    question = (pick ? choiceQuestion(pick, item.key, String(turn)) : null) ?? chooseFromPrepared(item, first && !leaks);
  }
  if (rung === 2) {
    const near = item.options.filter((option) => option !== item.answer);
    // 빈칸이 내용 낱말까지 덮으면(so loud that · If it rains) 단계와 상관없이 해석 먼저 — 고르기에선 보기가 알려 주던 것.
    question = { kind: "type", text: item.line, before: item.before, after: item.after, answer: item.answer, gloss: { en: "", raw: item.gloss }, from: item.key, near, ...(how.cue ? { cue: how.cue } : {}) };
  }
  if (rung === 3) question = spotQ;
  return question ? { rung, question } : null;
}

/** 표현 카드 하나 → 낼 칸과 문제(1 뜻 고르기 · 2 빈칸 쓰기 — 틀린 곳 데이터가 없어 2에서 끝). */
export function expressionAsk(language: string, key: string, current: number, seed: string): { rung: Rung; question: QuizQuestion } | null {
  const rung = askRung(current, (one) => one !== 3);
  if (!rung) return null;
  const question = cardQuiz(language, key, rung === 1 ? "hide" : "show", seed);
  return question ? { rung, question } : null;
}

/**
 * 소재 수업 퀴즈의 넣어 둔 칸(문법·표현) — Quizbank와 같은 재료로(연결 묶음 quiz-make, 사용자 2026-11-24 "맞추는 걸로"):
 * 고르기(까닭 — chooseFromPrepared) → 틀린 곳(틀린 곳 문항이 있으면, 까닭 — spotQuestion) → 빈칸 쓰기(next — 고르기와 다른 문장일 때만).
 * 해석 먼저는 Quizbank와 같은 규칙(고르기는 meaningFirst, 빈칸 쓰기는 늘 — QuizPlayer TypeView). 순수.
 */
export function preparedLessonQuiz(item: PreparedItem, spot: SpotItem | null, language: string, stage: number, next?: PreparedItem): QuizQuestion[] {
  const first = meaningFirst(stage, item);
  const out: QuizQuestion[] = [];
  const choose = chooseFromPrepared(item, first);
  if (choose) out.push(choose);
  const spotQ = spot ? spotQuestion(spot, language, item.key, false, first) : null;
  if (spotQ) out.push(spotQ);
  // 빈칸은 다른 문장으로만 — 방금 고른 문장이면 보기를 베끼면 됨(RULES 11④). 다른 문장이 없으면 빈칸은 수업의 다른 재료(lessonQuiz)가 맡는다.
  if (next && next.line !== item.line && next.line !== spot?.lines[0]) {
    const near = next.options.filter((option) => option !== next.answer);
    out.push({ kind: "type", text: next.line, before: next.before, after: next.after, answer: next.answer, gloss: { en: "", raw: next.gloss }, from: item.key, near });
  }
  return out;
}
