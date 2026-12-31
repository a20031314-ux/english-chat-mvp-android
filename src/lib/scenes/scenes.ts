/**
 * 영상 회화(장면) — VOA Let's Learn English를 대화 장면으로 자른 것(사용자 2026-12-31 "편집방식을 다시 설계하고 별도탭으로").
 *
 * - 장면 = 두 사람 이상의 대화 한 토막(12~62초). 해설·인사말은 자를 때 뺐다(scripts/scenes/build.py).
 * - 편 목록은 episodes.json(앱에 듦), 한 편의 대사·표현은 public/scenes/<id>.json(열 때 받음), 영상은 VOA 서버에서 바로.
 * - 본 자리와 막힌 표현은 이 폰에만. 점수·개수는 화면에 내지 않는다.
 */
import { compareToTarget } from "../roleplay/practice.ts";
import episodes from "./episodes.json" with { type: "json" };

export type Purpose = "daily" | "people" | "work" | "travel" | "interview";
export type Episode = { id: string; purpose: Purpose; ko: string; en: string; scenes: number };
/** 대사 한 줄. s·e(초)가 없으면 소리와 못 맞춘 줄 — 글로만 보인다. v = 이 줄의 낱말 [영어, 한국어 뜻]. */
export type SceneLine = { w: string; t: string; s?: number; e?: number; v?: [string, string][] };
/** 표현: l번째 줄의 a~b 글자, 한국어 뜻, o = 같은 말이 나오는 다른 편 [편, 장면, 줄]. */
export type SceneExpression = { l: number; a: number; b: number; ko: string; o?: [string, number, number] };
export type Scene = { a: number; b: number; lines: SceneLine[]; x: SceneExpression[] };
export type EpisodeData = { id: string; video: string; scenes: Scene[] };

export const EPISODES = episodes as Episode[];
export const PURPOSES: readonly Purpose[] = ["daily", "people", "work", "travel", "interview"];

export function episodeOf(id: string): Episode | null {
  return EPISODES.find((episode) => episode.id === id) ?? null;
}

/** 편 이름: 앱 언어가 한국어면 한국어, 그 밖은 영어. */
export function episodeName(episode: Episode, locale: string): string {
  return locale === "ko" ? episode.ko : episode.en;
}

export const stillOf = (id: string, scene?: number) => `/scenes/s/${id}${scene === undefined ? "" : `-${scene + 1}`}.webp`;

const loaded = new Map<string, Promise<EpisodeData>>();
export function loadEpisode(id: string): Promise<EpisodeData> {
  const kept = loaded.get(id);
  if (kept) return kept;
  const next = fetch(`/scenes/${id}.json`).then((response) => {
    if (!response.ok) throw new Error(`scenes ${response.status}`);
    return response.json() as Promise<EpisodeData>;
  });
  loaded.set(id, next);
  // 실패는 남기지 않는다 — 다시 누르면 다시 받는다.
  next.catch(() => loaded.delete(id));
  return next;
}

/** 대사가 있는 때(초)에 말하는 줄 번호. 줄 사이 틈에서는 앞 줄, 첫 줄 전이면 -1. */
export function lineAt(lines: readonly SceneLine[], time: number): number {
  let at = -1;
  lines.forEach((line, index) => {
    if (line.s !== undefined && line.s <= time + 0.05) at = index;
  });
  return at;
}

/** 맡을 수 있는 사람: 시간이 맞은 줄이 둘 이상, 많이 말하는 차례로 셋까지. 함께 말하는 줄("A & B")은 뺀다. */
export function rolesOf(scene: Scene): string[] {
  const count = new Map<string, number>();
  for (const line of scene.lines) {
    if (line.s !== undefined && !line.w.includes("&")) count.set(line.w, (count.get(line.w) ?? 0) + 1);
  }
  return [...count].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([who]) => who);
}

export type Turn = { from: number; to: number; s: number; e: number };
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
/** 한 번에 말할 만큼 — 이보다 길어지면 다음 차례로 나눈다. */
const TURN_WORDS = 12;

/** 맡은 사람의 차례: 이어지는 줄을 한 번에 말할 만큼씩 묶는다. 시간이 없는 줄은 차례가 되지 않는다. */
export function turnsOf(scene: Scene, who: string): Turn[] {
  const turns: Turn[] = [];
  scene.lines.forEach((line, index) => {
    if (line.w !== who || line.s === undefined || line.e === undefined) return;
    const last = turns.at(-1);
    const text = last ? scene.lines.slice(last.from, last.to + 1).reduce((n, row) => n + words(row.t), 0) : 0;
    if (last && last.to === index - 1 && text + words(line.t) <= TURN_WORDS) {
      last.to = index;
      last.e = line.e;
    } else turns.push({ from: index, to: index, s: line.s, e: line.e });
  });
  return turns;
}

export type Piece = { text: string; x: number | null };
/** 한 줄을 표현인 곳과 아닌 곳으로(x = scene.x 번호). 겹치는 표현은 앞선 것만. */
export function piecesOf(scene: Scene, line: number): Piece[] {
  const text = scene.lines[line]?.t ?? "";
  const pieces: Piece[] = [];
  let at = 0;
  scene.x.forEach((expression, x) => {
    if (expression.l !== line || expression.a < at) return;
    if (expression.a > at) pieces.push({ text: text.slice(at, expression.a), x: null });
    pieces.push({ text: text.slice(expression.a, expression.b), x });
    at = expression.b;
  });
  if (at < text.length) pieces.push({ text: text.slice(at), x: null });
  return pieces;
}

const SPOKEN: [RegExp, string][] = [[/\bwant to\b/gi, "wanna"], [/\bgoing to\b/gi, "gonna"], [/\bgot to\b/gi, "gotta"]];
/** 받아쓰기가 다르게 적는 것(둥근 따옴표, gonna ↔ going to)을 대사에 맞춘다 — 맞게 말했는데 틀린 것으로 보이지 않게. */
export function asWritten(line: string, heard: string): string {
  let text = heard.replace(/[’‘]/g, "'");
  for (const [long, short] of SPOKEN) if (new RegExp(`\\b${short}\\b`, "i").test(line)) text = text.replace(long, short);
  return text;
}

/** 들린 말에 그 표현의 낱말이 하나라도 빠지거나 바뀌었나. */
export function missedIn(expression: string, heard: string): boolean {
  return compareToTarget(expression, asWritten(expression, heard)).outcomes.some((outcome) => outcome.kind !== "kept");
}

// ── 이 폰에 남는 것 ────────────────────────────────────────────

const PLACE_KEY = "scenePlace.v1";
const AGAIN_KEY = "sceneAgain.v1";
/** 이어 볼 자리와 끝까지 본 편. */
export type Place = { ep: string; scene: number; done: string[] };
export type Again = { ep: string; scene: number; x: number };
const AGAIN_MAX = 40;

function read<T>(key: string): T | null {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // 저장이 막힌 기기에서는 이번에만.
  }
}

const FIRST: Place = { ep: EPISODES[0]!.id, scene: 0, done: [] };
export function cleanPlace(raw: unknown): Place {
  const row = raw as Partial<Place> | null;
  const episode = typeof row?.ep === "string" ? episodeOf(row.ep) : null;
  if (!episode) return FIRST;
  const scene = Number.isInteger(row!.scene) ? Math.min(Math.max(row!.scene!, 0), episode.scenes - 1) : 0;
  return { ep: episode.id, scene, done: Array.isArray(row!.done) ? row!.done.filter((id) => typeof id === "string" && episodeOf(id)) : [] };
}
export const readPlace = () => cleanPlace(read(PLACE_KEY));

/** 이 편을 끝냈을 때 다음 편: 같은 목적에서 아직 안 본 것, 없으면 전체에서, 다 봤으면 처음부터. */
export function nextEpisode(id: string, done: readonly string[]): string {
  const now = episodeOf(id);
  const at = EPISODES.findIndex((episode) => episode.id === id);
  const order = [...EPISODES.slice(at + 1), ...EPISODES.slice(0, at)].filter((episode) => !done.includes(episode.id));
  return (order.find((episode) => episode.purpose === now?.purpose) ?? order[0] ?? EPISODES[(at + 1) % EPISODES.length]!).id;
}

export function saveScene(ep: string, scene: number): void {
  write(PLACE_KEY, { ...readPlace(), ep, scene });
}
export function finishEpisode(ep: string): string {
  const done = [...readPlace().done.filter((id) => id !== ep), ep];
  const next = nextEpisode(ep, done);
  write(PLACE_KEY, { ep: next, scene: 0, done });
  return next;
}

const same = (a: Again, b: Again) => a.ep === b.ep && a.scene === b.scene && a.x === b.x;
export function readAgain(): Again[] {
  const rows = read<Again[]>(AGAIN_KEY);
  return Array.isArray(rows) ? rows.filter((row) => row && episodeOf(row.ep) && Number.isInteger(row.scene) && Number.isInteger(row.x)) : [];
}
export function addAgain(row: Again): void {
  write(AGAIN_KEY, [row, ...readAgain().filter((kept) => !same(kept, row))].slice(0, AGAIN_MAX));
}
export function dropAgain(row: Again): void {
  write(AGAIN_KEY, readAgain().filter((kept) => !same(kept, row)));
}
