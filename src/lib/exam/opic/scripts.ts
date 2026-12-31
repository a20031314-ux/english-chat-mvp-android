import { DRILL_KINDS } from "./drill.ts";
import { markRecords } from "../marks.ts";
import type { MyScript, ScriptLine } from "./study.ts";

/** 내 스크립트 — 이 폰에(localStorage), 로그인했으면 계정에도(../sync.ts). */
const KEY = "opicScripts.v1";
export const SCRIPTS_MAX = 100;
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

function write(list: readonly MyScript[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // 저장이 막혀 있으면 이번 화면에서만 쓴다.
  }
}

/** 바뀐 스크립트와 지운 스크립트를 같이 표시한다. */
export function saveScripts(list: readonly MyScript[]): void {
  const before = new Map(loadScripts().map((one) => [one.id, JSON.stringify(one)]));
  write(list);
  const kept = new Set(list.map((one) => one.id));
  markRecords(
    list.filter((one) => before.get(one.id) !== JSON.stringify(one)).map((one) => `s:${one.id}`),
    [...before.keys()].filter((id) => !kept.has(id)).map((id) => `s:${id}`),
  );
}

/** 계정에서 받은 것을 합친다. 이 폰의 스크립트와 합쳐 수를 넘어도 버리지 않는다. */
export function mergeScripts(values: readonly unknown[], gone: readonly string[]): void {
  const theirs = values.filter(isScript);
  if (!theirs.length && !gone.length) return;
  const replaced = new Set([...theirs.map((one) => one.id), ...gone]);
  write([...theirs, ...loadScripts().filter((one) => !replaced.has(one.id))].sort((a, b) => b.at - a.at));
}

export function clearScripts(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // 막혀 있으면 남긴 것도 없다.
  }
}
