import { chatPartnerForLanguage, defaultTutorGender } from "../chatPartner.ts";
import { markRecords } from "../exam/marks.ts";
import { CAST_LIMITS, ENGLISH_VOICES, MANNERS, MOODS, readTraits, voiceName, type Cast, type Manner, type Mood, type Trait, type Twist } from "../roleplay/cast.ts";
import { tutorAbout } from "../tutorAbout.ts";
import { isTutorSpeed, type TutorSpeed } from "../tutorSpeedValue.ts";
import type { TutorScene } from "./scenes.ts";

/**
 * 내 튜터 — 기본 튜터 하나(언어마다)와 내가 만든 튜터들(사용자 2026-12-31).
 * 이 폰에, 로그인했으면 계정에도(exam/sync.ts, 열쇠 `t:`). 기본 튜터는 바꿨을 때만 줄이 생기고, 그 줄을 지우면 처음 설정이다.
 */
const KEY = "myTutors.v1";
export const TUTORS_MAX = 50;

export const TUTOR_TYPES = ["friend", "love", "near", "work", "client", "interview", "travel"] as const;
export type TutorType = (typeof TUTOR_TYPES)[number];
export const TUTOR_LEVELS = ["auto", "easy", "hard"] as const;
export type TutorLevel = (typeof TUTOR_LEVELS)[number];

export type MyTutor = {
  id: string;
  lang: string;
  at: number;
  name: string;
  /** 없음 = 상대를 직접 적음(또는 기본 튜터). */
  type?: TutorType;
  /** 내 직업(직장·고객·면접관만) — 한국어 앱은 목록의 이름, 그 밖은 적은 글. */
  job?: string;
  role: string;
  me: string;
  traits: Trait[];
  manner?: Manner;
  mood?: Mood;
  voice: string;
  about: string;
  /** 이 튜터와의 통화 말 빠르기·난이도. 없으면 앱 설정·자동. */
  speed?: TutorSpeed;
  level?: TutorLevel;
};

/** 일할 때 만나는 상대 — 내 직업을 먼저 묻는다. */
export const asksJob = (type: TutorType | undefined): boolean => type === "work" || type === "client" || type === "interview";

export const baseId = (lang: string): string => `base-${lang}`;
export const isBase = (tutor: Pick<MyTutor, "id">): boolean => tutor.id.startsWith("base-");

/** 그 언어의 기본 튜터, 처음 설정. */
export function baseTutor(lang: string): MyTutor {
  const partner = chatPartnerForLanguage(lang);
  return { id: baseId(lang), lang, at: 0, name: partner.givenName, role: "", me: "", traits: [], voice: partner.voice, about: "" };
}

const known = <T extends string>(list: readonly T[], raw: unknown): T | undefined => (list as readonly unknown[]).includes(raw) ? (raw as T) : undefined;
const line = (raw: unknown, max: number) => (typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** 저장소나 계정에서 온 값. 모양이 다르면 버린다. */
export function readTutor(raw: unknown): MyTutor | null {
  if (typeof raw !== "object" || raw === null) return null;
  const row = raw as Record<string, unknown>;
  const name = line(row.name, CAST_LIMITS.name);
  if (typeof row.id !== "string" || !/^[\w.-]{1,60}$/.test(row.id) || typeof row.lang !== "string" || typeof row.at !== "number" || !name) return null;
  const type = known(TUTOR_TYPES, row.type);
  const manner = known(Object.keys(MANNERS) as Manner[], row.manner);
  const mood = known(Object.keys(MOODS) as Mood[], row.mood);
  const level = known(TUTOR_LEVELS, row.level);
  const job = line(row.job, CAST_LIMITS.me);
  const voices = [...ENGLISH_VOICES.map((one) => one.id), ...tutorVoices(row.lang).map((one) => one.id)];
  return {
    id: row.id,
    lang: row.lang,
    at: row.at,
    name,
    ...(type ? { type } : {}),
    ...(job ? { job } : {}),
    role: line(row.role, CAST_LIMITS.role),
    me: line(row.me, CAST_LIMITS.me),
    traits: readTraits(row.traits),
    ...(manner ? { manner } : {}),
    ...(mood ? { mood } : {}),
    voice: known(voices, row.voice) ?? chatPartnerForLanguage(row.lang).voice,
    about: line(row.about, CAST_LIMITS.about),
    ...(isTutorSpeed(row.speed) ? { speed: row.speed } : {}),
    ...(level && level !== "auto" ? { level } : {}),
  };
}

/** 고를 수 있는 목소리 — 영어 열셋, 다른 언어는 그 언어 튜터 둘의 목소리. */
export function tutorVoices(lang: string): readonly { id: string; gender: "f" | "m"; place?: "us" | "uk"; pitch?: "high" | "low" }[] {
  if (lang === "en") return ENGLISH_VOICES;
  return (["f", "m"] as const).map((gender) => ({ id: chatPartnerForLanguage(lang, gender).voice, gender }));
}

export const voiceGender = (tutor: Pick<MyTutor, "lang" | "voice">): "f" | "m" => tutorVoices(tutor.lang).find((one) => one.id === tutor.voice)?.gender ?? defaultTutorGender(tutor.lang);

/** 감정 표시는 영어 목소리만 따른다. */
export const spokenVoice = (tutor: MyTutor): string => voiceName(tutor.voice, tutor.lang === "en" ? tutor.mood : undefined);

/** 기본 튜터에서 사람이 바뀐 것이 있나 — 목소리만 바꾼 것은 같은 사람. */
export function changedPerson(tutor: MyTutor): boolean {
  const base = baseTutor(tutor.lang);
  return Boolean(tutor.name !== base.name || tutor.type || tutor.role || tutor.me || tutor.traits.length || tutor.manner || tutor.mood || tutor.about);
}

/** 지금 하는 일 — 직접 적은 "나", 없으면 고른 직업. */
export const meOf = (tutor: MyTutor): string => tutor.me || tutor.job || "";

/**
 * 통화에 보낼 상대. 기본 튜터를 바꾸지 않았고 상황도 없으면 null — 그때는 원래 통화 그대로.
 * 배경이 빈 기본 튜터는 원래 자기소개를 싣는다.
 */
export function castOf(tutor: MyTutor, extra: { scene?: TutorScene; twist?: Twist; last?: string } = {}): Cast | null {
  if (isBase(tutor) && !extra.scene && !changedPerson(tutor)) return null;
  const about = tutor.about || (isBase(tutor) ? tutorAbout(tutor.lang, voiceGender(tutor), "en").slice(0, CAST_LIMITS.about) : "");
  return {
    name: tutor.name,
    gender: voiceGender(tutor),
    role: tutor.role,
    me: extra.scene?.me ?? meOf(tutor),
    traits: tutor.traits,
    ...(tutor.manner ? { manner: tutor.manner } : {}),
    ...(tutor.mood ? { mood: tutor.mood } : {}),
    about,
    ...(extra.scene ? { scene: extra.scene.scene, goals: extra.scene.goals, ...(extra.scene.facts ? { facts: extra.scene.facts } : {}) } : {}),
    ...(extra.twist ? { twist: extra.twist } : {}),
    ...(extra.last ? { last: extra.last } : {}),
  };
}

/** 난이도를 정했으면 실시간 조절 값을 그 안에 묶는다. */
export const levelFor = (level: number, chosen: TutorLevel | undefined): number => (chosen === "easy" ? Math.min(level, 2) : chosen === "hard" ? Math.max(level, 4) : level);

const NAMES = { f: ["Emily", "Grace", "Olivia", "Hannah", "Chloe", "Nora"], m: ["Daniel", "Ryan", "Kevin", "Oliver", "Michael", "Lucas"] } as const;
/** 새 튜터의 처음 이름 — 아직 안 쓴 것. 영어가 아니면 그 언어 튜터의 이름. */
export function freshName(lang: string, gender: "f" | "m", taken: readonly string[]): string {
  if (lang !== "en") return chatPartnerForLanguage(lang, gender).givenName;
  return NAMES[gender].find((name) => !taken.includes(name)) ?? NAMES[gender][0];
}

// ── 저장 ──

const listeners = new Set<() => void>();
let cacheRaw: string | null = null;
let cache: readonly MyTutor[] = [];

export function subscribeTutors(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** 이 폰에 있는 것 전부(언어 상관없이). 같은 내용이면 같은 배열 — 화면이 그대로 읽는다. */
export function loadTutors(): readonly MyTutor[] {
  let raw = "[]";
  try {
    raw = globalThis.localStorage?.getItem(KEY) ?? "[]";
  } catch {
    // 저장이 막혀 있으면 빈 목록.
  }
  if (raw === cacheRaw) return cache;
  try {
    const list: unknown = JSON.parse(raw);
    cache = Array.isArray(list) ? list.map(readTutor).filter((one): one is MyTutor => one !== null) : [];
  } catch {
    cache = [];
  }
  cacheRaw = raw;
  return cache;
}

function write(list: readonly MyTutor[]): boolean {
  let kept = true;
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(list));
  } catch {
    kept = false;
  }
  for (const listener of listeners) listener();
  return kept;
}

/** 목록에 보일 튜터 — 기본 튜터가 맨 앞, 다음은 새로 만든 것부터. */
export function tutorsFor(all: readonly MyTutor[], lang: string): MyTutor[] {
  const mine = all.filter((one) => one.lang === lang);
  return [mine.find(isBase) ?? baseTutor(lang), ...mine.filter((one) => !isBase(one))];
}

export const findTutor = (lang: string, id: string): MyTutor | null => tutorsFor(loadTutors(), lang).find((one) => one.id === id) ?? null;

/** 새것은 만든 것 가운데 맨 앞, 있던 것은 제자리에서. */
export function saveTutor(tutor: MyTutor): boolean {
  const next = { ...tutor, at: Date.now() };
  const list = loadTutors();
  const kept = write(list.some((one) => one.id === next.id) ? list.map((one) => (one.id === next.id ? next : one)) : [next, ...list]);
  markRecords([`t:${next.id}`]);
  return kept;
}

/** 만든 튜터는 지우고, 기본 튜터는 처음 설정으로. 그 상대와의 기억도 함께. */
export function removeTutor(id: string): void {
  write(loadTutors().filter((one) => one.id !== id));
  forgetTutor(id);
  markRecords([], [`t:${id}`]);
}

/** 계정에서 받은 것을 합친다. */
export function mergeTutors(values: readonly unknown[], gone: readonly string[]): void {
  const theirs = values.map(readTutor).filter((one): one is MyTutor => one !== null);
  if (!theirs.length && !gone.length) return;
  const replaced = new Set([...theirs.map((one) => one.id), ...gone]);
  write([...theirs, ...loadTutors().filter((one) => !replaced.has(one.id))].sort((a, b) => b.at - a.at));
  for (const id of gone) forgetTutor(id);
}

export function clearTutors(): void {
  for (const key of [KEY, TALK_KEY, SCENES_KEY]) {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // 막혀 있으면 남긴 것도 없다.
    }
  }
  for (const listener of listeners) listener();
}

// ── 그 상대와의 기억(이 폰에만) ──

const TALK_KEY = "tutorTalk.v1";
const SCENES_KEY = "tutorScenes.v1";
/** 마지막 통화의 줄거리(앱 언어)와 다음 첫마디(학습 언어) — 이어서 통화가 쓴다. */
export type TutorTalk = { callId: string; at: number; summary: string; open: string };

function readMap(key: string): Record<string, unknown> {
  try {
    const raw: unknown = JSON.parse(globalThis.localStorage?.getItem(key) ?? "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
function writeMap(key: string, map: Record<string, unknown>): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(map));
  } catch {
    // 못 쓰면 다음에 새로 시작한다.
  }
  for (const listener of listeners) listener();
}

export function readTalk(id: string): TutorTalk | null {
  const row = readMap(TALK_KEY)[id] as Partial<TutorTalk> | undefined;
  return row && typeof row.summary === "string" && typeof row.open === "string" && typeof row.callId === "string" && typeof row.at === "number" ? (row as TutorTalk) : null;
}
export const saveTalk = (id: string, talk: TutorTalk): void => writeMap(TALK_KEY, { ...readMap(TALK_KEY), [id]: talk });

/** 만들어 둔 상황 — 상대나 앱 언어가 바뀌면(key) 다시 받는다. */
export function readMadeScenes(id: string, key: string): TutorScene[] | null {
  const row = readMap(SCENES_KEY)[id] as { key?: unknown; scenes?: unknown } | undefined;
  return row?.key === key && Array.isArray(row.scenes) && row.scenes.length ? (row.scenes as TutorScene[]) : null;
}
export const saveMadeScenes = (id: string, key: string, scenes: readonly TutorScene[]): void => writeMap(SCENES_KEY, { ...readMap(SCENES_KEY), [id]: { key, scenes } });

export function forgetTutor(id: string): void {
  for (const key of [TALK_KEY, SCENES_KEY]) {
    const map = readMap(key);
    if (!(id in map)) continue;
    delete map[id];
    writeMap(key, map);
  }
}
