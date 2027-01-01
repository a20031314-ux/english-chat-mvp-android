/**
 * 영상 회화(장면) — VOA Let's Learn English를 대화 장면으로 자른 것(사용자 2026-12-31 "편집방식을 다시 설계하고 별도탭으로").
 *
 * - 장면 = 두 사람 이상의 대화 한 토막(12~62초). 해설·인사말은 자를 때 뺐다(scripts/scenes/build.py).
 * - 편 목록은 episodes.json(앱에 듦), 한 편의 대사·표현은 public/scenes/<id>.json(열 때 받음), 영상은 VOA 서버에서 바로.
 * - 본 자리와 막힌 표현은 이 폰에만. 점수·개수는 화면에 내지 않는다.
 */
import { compareToTarget } from "../roleplay/practice.ts";
import { markRecords } from "../exam/marks.ts";
import episodes from "./episodes.json" with { type: "json" };

export type Purpose = "daily" | "people" | "work" | "travel" | "interview";
/** 분야 안의 작은 묶음. 순서 = 화면 순서. 면접은 편이 적어 묶음이 하나(머리 없음). */
export const GROUPS = {
  daily: ["home", "clothes", "shops", "road", "phone", "favors", "health", "learning"],
  people: ["first", "plans", "news", "feelings", "hobby", "opinion"],
  work: ["coworker", "meeting", "report", "media"],
  travel: ["depart", "sights", "local"],
  interview: ["interview"],
} as const satisfies Record<Purpose, readonly string[]>;
export type Group = (typeof GROUPS)[Purpose][number];
/** say = 편 제목. 그 편에 나오는 핵심 표현을 앱 언어와 상관없이 영어 그대로(사용자 2026-12-31). */
export type Episode = { id: string; purpose: Purpose; group: Group; say: string; scenes: number };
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

// ── 이 폰에 남는 것(로그인했으면 계정에도 — exam/sync.ts) ────────────────────────────────────────────

const PLACE_KEY = "scenePlace.v1";
const AGAIN_KEY = "sceneAgain.v1";
/** 계정과 맞추는 줄 이름(exam/records.ts). */
const NOW = "v:now";
const seenKey = (ep: string, scene: number) => `v:${ep}.${scene}`;
const againKey = (row: Again) => `x:${row.ep}.${row.scene}.${row.x}`;
/** 이어 볼 자리와 본 장면(편 → 장면 번호). */
export type Seen = Record<string, number[]>;
export type Place = { ep: string; scene: number; seen: Seen };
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

export function cleanPlace(raw: unknown): Place {
  const row = (raw ?? {}) as Partial<Place> & { done?: unknown };
  const seen: Seen = {};
  // 첫 판(2026-12-31)은 끝까지 본 편만 done으로 남겼다.
  if (Array.isArray(row.done)) for (const id of row.done) {
    const episode = typeof id === "string" ? episodeOf(id) : null;
    if (episode) seen[episode.id] = Array.from({ length: episode.scenes }, (_, index) => index);
  }
  if (row.seen && typeof row.seen === "object") for (const [id, scenes] of Object.entries(row.seen)) {
    const episode = episodeOf(id);
    if (episode && Array.isArray(scenes)) seen[id] = [...new Set(scenes)].filter((at) => Number.isInteger(at) && at >= 0 && at < episode.scenes);
  }
  const episode = typeof row.ep === "string" ? episodeOf(row.ep) : null;
  if (!episode) return { ep: EPISODES[0]!.id, scene: 0, seen };
  const scene = Number.isInteger(row.scene) ? Math.min(Math.max(row.scene!, 0), episode.scenes - 1) : 0;
  return { ep: episode.id, scene, seen };
}
export const readPlace = () => cleanPlace(read(PLACE_KEY));

/** 본 영상 = 그 편의 장면을 모두 봤음. */
export function isSeen(episode: Episode, seen: Seen): boolean {
  return (seen[episode.id]?.length ?? 0) >= episode.scenes;
}

/** 이 편을 끝냈을 때 다음 편: 같은 묶음 → 같은 분야 → 전체에서 아직 안 본 것, 다 봤으면 바로 다음 편. */
export function nextEpisode(id: string, seen: Seen): string {
  const now = episodeOf(id);
  const at = EPISODES.findIndex((episode) => episode.id === id);
  const order = [...EPISODES.slice(at + 1), ...EPISODES.slice(0, at)];
  const fresh = order.filter((episode) => !isSeen(episode, seen));
  return (fresh.find((episode) => episode.group === now?.group) ?? fresh.find((episode) => episode.purpose === now?.purpose) ?? fresh[0] ?? order[0]!).id;
}

export function saveScene(ep: string, scene: number): void {
  write(PLACE_KEY, { ...readPlace(), ep, scene });
  markRecords([NOW]);
}
/** 장면을 끝까지 봤거나 보고 다음 차례로 넘어갔을 때. */
export function markSeen(ep: string, scene: number): void {
  const place = readPlace();
  const had = place.seen[ep] ?? [];
  if (had.includes(scene)) return;
  write(PLACE_KEY, { ...place, seen: { ...place.seen, [ep]: [...had, scene] } });
  markRecords([seenKey(ep, scene)]);
}
export function finishEpisode(ep: string): string {
  const { seen } = readPlace();
  const next = nextEpisode(ep, seen);
  write(PLACE_KEY, { ep: next, scene: 0, seen });
  markRecords([NOW]);
  return next;
}

const same = (a: Again, b: Again) => a.ep === b.ep && a.scene === b.scene && a.x === b.x;
export function readAgain(): Again[] {
  const rows = read<Again[]>(AGAIN_KEY);
  return Array.isArray(rows) ? rows.filter(isAgain) : [];
}
const isAgain = (value: unknown): value is Again => {
  const row = value as Again | null;
  return Boolean(row && typeof row.ep === "string" && episodeOf(row.ep) && Number.isInteger(row.scene) && Number.isInteger(row.x));
};
function keepAgain(rows: readonly Again[], changed: readonly Again[], removed: readonly Again[] = []): void {
  write(AGAIN_KEY, rows.slice(0, AGAIN_MAX));
  markRecords(changed.map(againKey), [...removed, ...rows.slice(AGAIN_MAX)].map(againKey));
}
export function addAgain(row: Again): void {
  keepAgain([row, ...readAgain().filter((kept) => !same(kept, row))], [row]);
}
export function dropAgain(row: Again): void {
  keepAgain(readAgain().filter((kept) => !same(kept, row)), [], [row]);
}

export function placeRows(): [string, unknown][] {
  if (!read(PLACE_KEY)) return [];
  const { ep, scene, seen } = readPlace();
  return [[NOW, { ep, scene }], ...Object.entries(seen).flatMap(([id, scenes]) => scenes.map((at): [string, unknown] => [seenKey(id, at), { ep: id, scene: at }]))];
}
export const againRows = (): [string, unknown][] => readAgain().map((row) => [againKey(row), row]);

/** 계정에서 받은 것을 합친다. 본 장면은 장면마다 한 줄이라 어느 폰에서 봤든 더해진다. */
export function mergePlace(rows: readonly (readonly [string, unknown])[]): void {
  if (!rows.length) return;
  const place = readPlace();
  let now: { ep: string; scene: number } = place;
  const seen: Seen = { ...place.seen };
  for (const [key, value] of rows) {
    const row = value as { ep: string; scene: number };
    if (key === NOW) now = row;
    else seen[row.ep] = [...(seen[row.ep] ?? []), row.scene];
  }
  write(PLACE_KEY, cleanPlace({ ep: now.ep, scene: now.scene, seen }));
}
export function mergeAgain(values: readonly unknown[], gone: readonly string[]): void {
  const theirs = values.filter(isAgain).map(({ ep, scene, x }) => ({ ep, scene, x }));
  if (!theirs.length && !gone.length) return;
  const out = new Set([...theirs.map(againKey), ...gone.map((id) => `x:${id}`)]);
  keepAgain([...theirs, ...readAgain().filter((row) => !out.has(againKey(row)))], []);
}
export function clearScenes(): void {
  try {
    globalThis.localStorage?.removeItem(PLACE_KEY);
    globalThis.localStorage?.removeItem(AGAIN_KEY);
  } catch {
    // 막혀 있으면 남긴 것도 없다.
  }
}
