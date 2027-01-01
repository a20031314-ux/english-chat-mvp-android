import { diffWords } from "../../textDiff.ts";
import type { Fix } from "./analysis.ts";

/** 발화 분석 화면의 글 — 말한 답을 문장으로 나누고, 고친 말을 그 자리에 놓는다(순수 모듈). */
export type SpeechPart = { text: string; fix?: Fix };
export type SpeechLine = { parts: SpeechPart[] };

const WORD = /[\p{L}\p{M}\p{N}]+(?:['’\-.][\p{L}\p{M}\p{N}]+)*/gu;
const words = (text: string) => [...text.matchAll(WORD)].map((one) => ({ key: one[0].toLowerCase().replace(/’/g, "'"), from: one.index, to: one.index + one[0].length }));

type Spot = { from: number; to: number; fix: Fix };

/** 고친 말마다 답의 어디인지 — 낱말 순서로 찾고, 서로 겹치면 먼저 온 것만. 못 찾은 것은 lost. */
function spots(text: string, fixes: readonly Fix[]): { found: Spot[]; lost: Fix[] } {
  const said = words(text);
  const found: Spot[] = [];
  const lost: Fix[] = [];
  for (const fix of fixes) {
    const want = words(fix.said).map((one) => one.key);
    const at = want.length
      ? said.findIndex((_, start) => {
          const last = said[start + want.length - 1];
          return Boolean(last) && want.every((key, n) => said[start + n]!.key === key) && !found.some((one) => one.from < last!.to && said[start]!.from < one.to);
        })
      : -1;
    if (at < 0) lost.push(fix);
    else found.push({ from: said[at]!.from, to: said[at + want.length - 1]!.to, fix });
  }
  return { found: found.sort((a, b) => a.from - b.from), lost };
}

/** 문장마다 한 줄. 고친 말이 문장 끝을 넘으면 그 문장들을 한 줄로 둔다. 답에서 못 찾은 고친 말은 끝에 따로. */
export function speechLines(text: string, fixes: readonly Fix[]): SpeechLine[] {
  const { found, lost } = spots(text, fixes);
  const ends = [...text.matchAll(/[.!?]+["')\]]*(?=\s)/g)].map((one) => one.index + one[0].length).filter((end) => !found.some((spot) => spot.from < end && end < spot.to));
  const lines: SpeechLine[] = [];
  let from = 0;
  for (const to of [...ends, text.length]) {
    const parts: SpeechPart[] = [];
    let at = from;
    for (const spot of found.filter((one) => one.from >= from && one.from < to)) {
      if (spot.from > at) parts.push({ text: text.slice(at, spot.from) });
      parts.push({ text: text.slice(spot.from, spot.to), fix: spot.fix });
      at = spot.to;
    }
    if (to > at) parts.push({ text: text.slice(at, to) });
    if (parts.some((part) => part.text.trim())) lines.push({ parts: parts.map((part, index) => (index ? part : { ...part, text: part.text.trimStart() })) });
    from = to;
  }
  return [...lines, ...lost.map((fix) => ({ parts: [{ text: fix.said, fix }] }))];
}

export type Change = { type: "same" | "remove" | "add"; text: string };

/** 말한 것 → 고친 것. 이어 바뀐 낱말은 한 덩어리로(지운 말 다음에 넣은 말), 문장부호는 말이 아니라서 견주지 않는다. */
export function changesIn(said: string, right: string): Change[] {
  const target = /[.!?]$/.test(said) ? right : right.replace(/[.!?]+$/, "");
  const changes: Change[] = [];
  let removed = "";
  let added = "";
  let gap = "";
  const flush = () => {
    const edge = /^\s/.test(removed || added);
    gap ||= /\s$/.test(added || removed) ? " " : "";
    if (edge && (removed.trim() || added.trim())) changes.push({ type: "same", text: " " });
    if (removed.trim()) changes.push({ type: "remove", text: removed.trim() });
    if (removed.trim() && added.trim()) changes.push({ type: "same", text: " " });
    if (added.trim()) changes.push({ type: "add", text: added.trim() });
    if (gap && (removed.trim() || added.trim())) changes.push({ type: "same", text: gap });
    removed = added = gap = "";
  };
  for (const part of diffWords(said, target)) {
    if (part.type === "remove") {
      removed += gap + part.text;
      if (added) added += gap;
      gap = "";
    } else if (part.type === "add") {
      if (gap) { if (removed) removed += gap; added += gap; gap = ""; }
      added += part.text;
    } else if (!part.text.trim() && (removed || added)) {
      gap += part.text;
    } else {
      flush();
      const last = changes.at(-1);
      const text = part.matchText ?? part.text;
      if (last?.type === "same") last.text += text;
      else changes.push({ type: "same", text });
    }
  }
  flush();
  return changes;
}
