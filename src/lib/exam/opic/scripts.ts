import { DRILL_KINDS } from "./drill.ts";
import type { MyScript, ScriptLine } from "./study.ts";

/** 내 스크립트 — 이 폰에만(localStorage). 서버에 보내지 않는다. */
const KEY = "opicScripts.v1";
export const SCRIPTS_MAX = 40;
export const LINES_MAX = 40;

const isScript = (value: unknown): value is MyScript => {
  const one = value as MyScript | null;
  return Boolean(one && typeof one.id === "string" && typeof one.at === "number" && DRILL_KINDS.includes(one.kind) && Array.isArray(one.lines) && one.lines.every((line) => typeof line?.en === "string"));
};

export function parseScripts(raw: string | null): MyScript[] {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(list) ? list.filter(isScript) : [];
  } catch {
    return [];
  }
}

/** 고친 것을 맨 앞에. 줄이 없어진 스크립트는 지운다. */
export function withScript(list: readonly MyScript[], next: MyScript): MyScript[] {
  const rest = list.filter((one) => one.id !== next.id);
  return (next.lines.length ? [{ ...next, lines: next.lines.slice(0, LINES_MAX) }, ...rest] : rest).slice(0, SCRIPTS_MAX);
}

/** 문장 틀에서 한 줄 넣기 — 그 유형으로 쌓던 스크립트에 잇고, 없으면 새로. 모범답안에서 온 것에는 섞지 않는다. */
export function withLine(list: readonly MyScript[], kind: MyScript["kind"], line: ScriptLine, now: number): MyScript[] {
  const mine = list.find((one) => one.kind === kind && !one.question && one.lines.length < LINES_MAX);
  return withScript(list, mine ? { ...mine, at: now, lines: [...mine.lines, line] } : { id: `script-${now}`, at: now, kind, lines: [line] });
}

export function loadScripts(): MyScript[] {
  try {
    return parseScripts(window.localStorage.getItem(KEY));
  } catch {
    return [];
  }
}

export function saveScripts(list: readonly MyScript[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // 저장이 막혀 있으면 이번 화면에서만 쓴다.
  }
}
