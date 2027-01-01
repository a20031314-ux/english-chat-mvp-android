/**
 * 영상 회화 — VOA Let's Learn English를 1분 안팎의 대화 영상으로 나눈 것(사용자 2026-12-31 "한편당 1분내외로")과 English in a Minute의 관용 표현 영상(em-, 한 편에 표현 하나), YouTube의 CC BY 대화 영상(yt-).
 *
 * - 자르기·제목·해석은 scripts/scenes/build.py(대화)·minute.py(관용 표현)·yt.py(YouTube). 인사말은 자를 때 뺐다.
 * - 목록은 clips.json(앱에 듦), 영상 하나의 대사·표현은 public/scenes/<id>.json(열 때 받음), 영상은 VOA 서버나 YouTube에서 바로.
 * - 보던 영상과 본 표시는 이 폰에(로그인했으면 계정에도). 점수·개수는 화면에 내지 않는다.
 */
import { markRecords } from "../exam/marks.ts";
import { noteStudied } from "../studied.ts";
import type { TutorScene } from "../tutors/scenes.ts";
import clips from "./clips.json" with { type: "json" };

export type Purpose = "daily" | "solve" | "work" | "travel" | "interview" | "idiom";
/** 분야 안의 작은 묶음. 순서 = 화면 순서. */
export const GROUPS = {
  daily: ["first", "plans", "news", "feelings", "home", "clothes", "hobby", "exercise", "opinion"],
  solve: ["shops", "road", "phone", "favors", "health", "learning", "school"],
  work: ["coworker", "meeting", "tasks", "report", "media"],
  travel: ["depart", "sights", "local"],
  interview: ["answers", "interview"],
  idiom: ["nerves", "joy", "upset", "person", "relation", "talk", "trust", "know", "decide", "timing", "try", "effort", "success", "fail", "trouble", "money"],
} as const satisfies Record<Purpose, readonly string[]>;
export type Group = (typeof GROUPS)[Purpose][number];
/** 영상 하나. id = 원본 편-번호(관용 표현은 em-편, YouTube는 yt-영상-번호), say = 제목(그 영상에 나오는 말을 앱 언어와 상관없이 영어 그대로, 사용자 2026-12-31). 같은 원본은 목록에서 이어진다. */
export type Clip = { id: string; purpose: Purpose; group: Group; say: string };
/** 대사 한 줄. w = 말하는 사람(모르면 빈칸), k = 한국어 해석, s·e(초)가 없으면 소리와 못 맞춘 줄 — 글로만 보인다. v = 이 줄의 낱말 [영어, 한국어 뜻]. */
export type SceneLine = { w: string; t: string; k: string; s?: number; e?: number; v?: [string, string][] };
/** 표현: l번째 줄의 a~b 글자, ko = 한국어 뜻, n = 언제 쓰는 말인지(한국어). */
export type SceneExpression = { l: number; a: number; b: number; ko: string; n: string };
/** 트는 구간 [처음, 끝](초) — 사이의 해설은 건너뛴다. */
export type Span = [number, number];
/** 영상이 끝난 뒤의 통화 상황(한국어, 첫마디만 영어) — scripts/scenes/talk.txt. 관용 표현 영상에는 없다. */
export type ClipTalk = { title: string; scene: string; open: string };
/** video(VOA) 아니면 yt(YouTube 영상 id)와 by(만든 곳·원제목 — CC BY 표기). yt의 s·e는 줄이 아니라 자막 토막의 것이라 같은 토막의 줄은 시간이 같다. */
export type ClipData = { id: string; video?: string; yt?: string; by?: { name: string; title: string }; p: Span[]; lines: SceneLine[]; x: SceneExpression[]; c?: ClipTalk };

export const CLIPS = clips as Clip[];
export const PURPOSES: readonly Purpose[] = ["daily", "solve", "work", "travel", "interview", "idiom"];

export function clipOf(id: string): Clip | null {
  return CLIPS.find((clip) => clip.id === id) ?? null;
}

/** 이 영상의 상황으로 통화할 때 넘기는 장면 — 할 일은 그 상황과 영상의 표현 쓰기. */
export function callScene(clip: Clip, talk: ClipTalk): TutorScene {
  return { id: `clip-${clip.id}`, title: talk.title, scene: talk.scene, goals: [talk.title, `"${clip.say}" 쓰기`], open: talk.open };
}

/** 첫 화면의 두 갈래 — 장면(대화)과 표현(관용 표현). */
export const SCENE_PURPOSES = PURPOSES.filter((purpose) => purpose !== "idiom");
export const clipsOf = (group: Group) => CLIPS.filter((clip) => clip.group === group);

/** 영상의 그림. YouTube 영상은 YouTube의 그림 — 나눈 영상은 둘째부터 그쯤의 장면. */
export function stillOf(id: string): string {
  const youtube = /^yt-(.+)-(\d)$/.exec(id);
  return youtube ? `https://i.ytimg.com/vi/${youtube[1]}/mq${youtube[2] === "1" ? "default" : youtube[2]}.jpg` : `/scenes/s/${id}.webp`;
}

const loaded = new Map<string, Promise<ClipData>>();
export function loadClip(id: string): Promise<ClipData> {
  const kept = loaded.get(id);
  if (kept) return kept;
  const next = fetch(`/scenes/${id}.json`).then((response) => {
    if (!response.ok) throw new Error(`scenes ${response.status}`);
    return response.json() as Promise<ClipData>;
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

/**
 * 그 줄만 트는 구간 — 앞뒤로 조금 여유를 두되 다음 줄의 소리는 넣지 않는다.
 * 시간이 없는 줄은 시간이 있는 앞뒤 줄 사이, 그 사이가 없으면(바로 붙음·장면이 바뀜) null.
 */
export function spanOf(data: Pick<ClipData, "lines" | "p" | "yt">, index: number): Span | null {
  const line = data.lines[index];
  if (!line) return null;
  // YouTube 자막은 토막이 시작하는 때(초 단위)뿐이라 토막을 통째로, 끝말이 잘리지 않게 조금 더.
  if (data.yt) return [line.s!, line.e! + 0.4];
  const next = data.lines.slice(index + 1).find((row) => row.s !== undefined)?.s ?? Infinity;
  if (line.s === undefined || line.e === undefined) {
    const before = data.lines.slice(0, index).reverse().find((row) => row.e !== undefined)?.e ?? 0;
    const home = data.p.find(([a, b]) => b > before + 0.4 && a < next);
    if (!home) return null;
    const span: Span = [Math.max(home[0], before), Math.min(home[1], next - 0.1)];
    return span[1] - span[0] >= 0.4 ? span : null;
  }
  // 다음 줄이 바로 붙어 있으면 조금 먼저 끊는다 — 적힌 끝은 말이 끝난 뒤까지 넉넉하다.
  return [Math.max(0, line.s - 0.08), Math.max(line.e - 0.12, Math.min(line.e + 0.2, next - 0.12))];
}

/** 그때(초)부터 끝까지 남은 구간들. 끝이면 처음부터. */
export function restFrom(spans: readonly Span[], time: number): Span[] {
  const rest = spans.filter(([, b]) => b > time + 0.3).map(([a, b]): Span => [Math.max(a, time), b]);
  return rest.length ? rest : spans.map(([a, b]): Span => [a, b]);
}

/** 함께 틀고 함께 밝히는 줄 — 같은 줄이거나, YouTube 영상에서 같은 자막 토막. */
export function together(data: Pick<ClipData, "lines" | "yt">, a: number, b: number): boolean {
  return a === b || (data.yt !== undefined && data.lines[a] !== undefined && data.lines[a]!.s === data.lines[b]?.s);
}

export type Piece = { text: string; x: number | null };
/** 한 줄을 표현인 곳과 아닌 곳으로(x = scene.x 번호). 겹치는 표현은 앞선 것만. */
export function piecesOf(scene: Pick<ClipData, "lines" | "x">, line: number): Piece[] {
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

// ── 이 폰에 남는 것(로그인했으면 계정에도 — exam/sync.ts) ────────────────────────────────────────────

const PLACE_KEY = "scenePlace.v1";
/** 계정과 맞추는 줄 이름(exam/records.ts) — 다음에 볼 영상 하나와 본 영상마다 하나. */
const NOW = "v:now";
const seenKey = (id: string) => `v:${id}`;
/** 다음에 볼 영상과 본 영상들. */
export type Place = { id: string; seen: string[] };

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
  const row = (raw ?? {}) as { id?: unknown; seen?: unknown };
  return {
    id: typeof row.id === "string" && clipOf(row.id) ? row.id : CLIPS[0]!.id,
    seen: Array.isArray(row.seen) ? [...new Set(row.seen)].filter((id) => typeof id === "string" && clipOf(id)) : [],
  };
}
export const readPlace = () => cleanPlace(read(PLACE_KEY));

/** 다음 영상: 같은 묶음 → 같은 분야 → 전체에서 아직 안 본 것, 다 봤으면 바로 다음 것. */
export function nextClip(id: string, seen: readonly string[]): string {
  const now = clipOf(id);
  const at = CLIPS.findIndex((clip) => clip.id === id);
  const order = [...CLIPS.slice(at + 1), ...CLIPS.slice(0, at)];
  const fresh = order.filter((clip) => !seen.includes(clip.id));
  return (fresh.find((clip) => clip.group === now?.group) ?? fresh.find((clip) => clip.purpose === now?.purpose) ?? fresh[0] ?? order[0]!).id;
}

export function openClip(id: string): void {
  write(PLACE_KEY, { ...readPlace(), id });
  markRecords([NOW]);
}
/** 끝까지 봤거나 다음 영상으로 넘어갔을 때 — 다음에 볼 영상도 옮긴다. */
export function finishClip(id: string): void {
  noteStudied("clip", id);
  const had = readPlace().seen;
  const seen = [...new Set([...had, id])];
  write(PLACE_KEY, { id: nextClip(id, seen), seen });
  markRecords(had.includes(id) ? [NOW] : [NOW, seenKey(id)]);
}

export function placeRows(): [string, unknown][] {
  if (!read(PLACE_KEY)) return [];
  const { id, seen } = readPlace();
  return [[NOW, { id }], ...seen.map((one): [string, unknown] => [seenKey(one), { id: one }])];
}
/** 계정에서 받은 것을 합친다. 본 영상은 영상마다 한 줄이라 어느 폰에서 봤든 더해진다. */
export function mergePlace(rows: readonly (readonly [string, unknown])[]): void {
  if (!rows.length) return;
  const place = readPlace();
  const idOf = (value: unknown) => (value as { id?: unknown } | null)?.id;
  const now = rows.find(([key]) => key === NOW);
  const seen = rows.filter(([key]) => key !== NOW).map(([, value]) => idOf(value));
  write(PLACE_KEY, cleanPlace({ id: now ? idOf(now[1]) : place.id, seen: [...place.seen, ...seen] }));
}
export function clearScenes(): void {
  try {
    globalThis.localStorage?.removeItem(PLACE_KEY);
  } catch {
    // 막혀 있으면 남긴 것도 없다.
  }
}

const KOREAN_KEY = "sceneKorean.v1";
/** 대사 아래 한국어 해석 — 끈 적이 없으면 켜짐. */
export function readKorean(): boolean {
  return read<number>(KOREAN_KEY) !== 0;
}
export function writeKorean(on: boolean): void {
  write(KOREAN_KEY, on ? 1 : 0);
}
