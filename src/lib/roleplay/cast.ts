/**
 * 통화 상대의 설정 — 앱과 서버가 같이 쓴다(순수 모듈, 사용자 2026-12-31 "상대 만들기").
 *
 * 앱은 고른 것을 id로, 적은 것은 글 그대로 보내고, 모델이 읽는 말로 바꾸는 것은 여기 한 곳.
 * 지시문은 짧게: 누구이고, 상대가 누구이고, 무슨 상황인지만. 제한을 늘리지 않는다(사용자 "제한은 풀어주는 흐름").
 */
import { TTS_VOICES } from "./voices.ts";

export const TRAITS = {
  talkative: "talkative",
  quiet: "quiet, says little",
  funny: "likes to joke",
  honest: "blunt and honest",
  curious: "curious",
  patient: "patient",
  hasty: "impatient",
  picky: "picky",
  warm: "warm-hearted",
  careful: "careful about details",
  shy: "shy",
  confident: "very confident",
} as const;
export type Trait = keyof typeof TRAITS;
export const MAX_TRAITS = 3;

export const MANNERS = {
  kind: "kind and friendly",
  blunt: "curt, with few pleasantries",
  formal: "polite but strictly businesslike",
} as const;
export type Manner = keyof typeof MANNERS;

/** 분위기 — 목소리에는 감정 표시(tag)로, 지시문에는 말로. */
export const MOODS = {
  happy: { say: "cheerful", tag: "happy" },
  calm: { say: "calm", tag: "calm" },
  cross: { say: "a little irritated", tag: "frustrated" },
} as const;
export type Mood = keyof typeof MOODS;

/** 돌발 상황 — any는 이 셋 중 하나로 통화를 걸 때 정한다. */
export const TWISTS = {
  hard: "You are harder to please than usual and do not agree easily.",
  hurry: "You are short of time and have to go soon.",
  trouble: "Partway through, an unexpected problem comes up that you both have to deal with.",
} as const;
export type Twist = keyof typeof TWISTS;

export type VoiceInfo = { id: string; gender: "f" | "m"; place: "us" | "uk"; pitch: "high" | "low"; slug?: string };

/**
 * 영어 목소리 열셋 — 실시간 튜터 목소리 둘(marin·ash)와 Voxtral이 미리 갖춘 열하나.
 * 높음·낮음은 같은 문장을 읽혀 잰 높이(2026-12-31)를 같은 성별 안에서 가른 것.
 */
export const ENGLISH_VOICES: readonly VoiceInfo[] = [
  { id: "marin", gender: "f", place: "us", pitch: "low" },
  { id: "sheila", gender: "f", place: "us", pitch: "high", slug: "voice_478" },
  { id: "margaret", gender: "f", place: "us", pitch: "high", slug: "voice_447" },
  { id: "sky", gender: "f", place: "uk", pitch: "high", slug: "voice_1786" },
  { id: "mary", gender: "f", place: "uk", pitch: "high", slug: "voice_1787" },
  { id: "harriet", gender: "f", place: "uk", pitch: "low", slug: "voice_590" },
  { id: "ash", gender: "m", place: "us", pitch: "low" },
  { id: "rob", gender: "m", place: "us", pitch: "high", slug: "voice_485" },
  { id: "james", gender: "m", place: "us", pitch: "low", slug: "voice_3150" },
  { id: "fred", gender: "m", place: "uk", pitch: "high", slug: "voice_591" },
  { id: "hugo", gender: "m", place: "uk", pitch: "high", slug: "voice_3149" },
  { id: "david", gender: "m", place: "uk", pitch: "low", slug: "voice_1788" },
  { id: "howard", gender: "m", place: "uk", pitch: "low", slug: "voice_3147" },
];

/** 소리를 부를 때의 이름 — `목소리` 또는 `목소리.분위기`. 주소와 캐시에 그대로 들어간다. */
export const voiceName = (voice: string, mood?: Mood): string => (mood ? `${voice}.${mood}` : voice);

/** `/api/tts`가 받은 목소리 이름을 읽는다. 모르는 이름이면 null. */
export function readVoiceName(raw: unknown): { voice: string; slug?: string; gender?: "f" | "m"; place?: "us" | "uk"; mood?: Mood } | null {
  if (typeof raw !== "string") return null;
  const [voice = "", mood, extra] = raw.split(".");
  if (extra !== undefined || (mood !== undefined && !(mood in MOODS))) return null;
  const known = ENGLISH_VOICES.find((one) => one.id === voice);
  if (!known && !(TTS_VOICES as readonly string[]).includes(voice)) return null;
  return { voice, ...(known ? { slug: known.slug, gender: known.gender, place: known.place } : {}), ...(mood ? { mood: mood as Mood } : {}) };
}

/** 감정 표시는 맨 앞에 두면 소리로 읽힐 때가 있어 첫 낱말 뒤에 둔다. */
export function withMoodTag(text: string, mood?: Mood): string {
  if (!mood) return text;
  const cut = text.search(/\s/);
  return cut < 0 ? text : `${text.slice(0, cut)} [emotion=${MOODS[mood].tag}]${text.slice(cut)}`;
}

/** 통화 한 번의 상대와 상황. 글은 앱 언어나 학습 언어 — 모델이 읽는다. */
export type Cast = {
  name: string;
  gender?: "f" | "m";
  /** 상대가 누구인지(비면 편한 말동무). */
  role: string;
  /** 학습자가 누구인지. */
  me: string;
  traits: Trait[];
  manner?: Manner;
  mood?: Mood;
  about: string;
  scene?: string;
  facts?: string;
  goals?: string[];
  twist?: Twist;
  /** 지난 통화 요약 — 이어서 통화할 때만. */
  last?: string;
};

export const CAST_LIMITS = { name: 20, role: 40, me: 40, about: 240, scene: 300, facts: 300, goal: 80, goals: 4, last: 600 } as const;

const line = (raw: unknown, max: number): string => (typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, max) : "");
const keyOf = <T extends object>(table: T, raw: unknown): keyof T | undefined => (typeof raw === "string" && Object.hasOwn(table, raw) ? (raw as keyof T) : undefined);

/** 밖에서 온 값(요청·저장된 통화)을 믿을 수 있는 모양으로. 이름이 없으면 null. */
export function readCast(raw: unknown): Cast | null {
  if (typeof raw !== "object" || raw === null) return null;
  const row = raw as Record<string, unknown>;
  const name = line(row.name, CAST_LIMITS.name);
  if (!name) return null;
  const manner = keyOf(MANNERS, row.manner);
  const mood = keyOf(MOODS, row.mood);
  const twist = keyOf(TWISTS, row.twist);
  const scene = line(row.scene, CAST_LIMITS.scene);
  const facts = line(row.facts, CAST_LIMITS.facts);
  const last = line(row.last, CAST_LIMITS.last);
  const goals = Array.isArray(row.goals) ? row.goals.map((goal) => line(goal, CAST_LIMITS.goal)).filter(Boolean).slice(0, CAST_LIMITS.goals) : [];
  return {
    name,
    ...(row.gender === "f" || row.gender === "m" ? { gender: row.gender } : {}),
    role: line(row.role, CAST_LIMITS.role),
    me: line(row.me, CAST_LIMITS.me),
    traits: readTraits(row.traits),
    ...(manner ? { manner } : {}),
    ...(mood ? { mood } : {}),
    about: line(row.about, CAST_LIMITS.about),
    ...(scene ? { scene } : {}),
    ...(facts ? { facts } : {}),
    ...(goals.length ? { goals } : {}),
    ...(twist ? { twist } : {}),
    ...(last ? { last } : {}),
  };
}

export function readTraits(raw: unknown): Trait[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw)].filter((one): one is Trait => keyOf(TRAITS, one) !== undefined).slice(0, MAX_TRAITS);
}

/** 사람이 적었을 수 있는 글 전부 — 서버가 통화 전에 검사한다. */
export const castWriting = (cast: Cast): string => [cast.name, cast.role, cast.me, cast.about, cast.scene, cast.facts, ...(cast.goals ?? []), cast.last].filter(Boolean).join("\n");

const stop = (text: string) => (/[.!?。！？।]$/.test(text) ? text : `${text}.`);

/** 누구이고 무슨 상황인지 — 모델에게 주는 글. 학습자는 "그 언어를 배우는 사람"이라고만 한다. */
export function castBrief(cast: Cast, languages: { target: string; native: string }): string {
  return [
    `You are talking out loud on the phone with ${languages.native ? `a ${languages.native} speaker` : "someone"} who is learning ${languages.target}.`,
    `You are ${cast.name}${cast.gender ? `, a ${cast.gender === "f" ? "woman" : "man"}` : ""}. ${cast.role ? `To them you are: ${stop(cast.role)}` : "You are easy company, someone they just enjoy talking with."}${cast.me ? ` They are: ${stop(cast.me)}` : ""}`,
    cast.traits.length ? `Personality: ${cast.traits.map((one) => TRAITS[one]).join("; ")}.` : "",
    cast.about ? `Background: ${stop(cast.about)}` : "",
    cast.manner || cast.mood ? `You come across as ${[cast.manner && MANNERS[cast.manner], cast.mood && MOODS[cast.mood].say].filter(Boolean).join(", ")}.` : "",
    cast.scene ? `Situation: ${stop(cast.scene)}${cast.facts ? ` ${stop(cast.facts)}` : ""}` : "",
    cast.goals?.length ? `They want to: ${cast.goals.join("; ")}. Do not name these goals or do them for them.` : "",
    cast.twist ? TWISTS[cast.twist] : "",
    cast.last ? `The last time you two talked: ${stop(cast.last)} Carry on from there.` : "",
    `Talk with them as this person, the way this person really would.${cast.scene ? " Stay in this situation until it is settled, then talk freely." : " Talk about whatever comes up."} Everything said on your side so far was you.`,
    `Keep it fit for a general audience: nothing sexual, no romance with anyone under 18, no help with crime or self-harm. If it goes there, turn the talk elsewhere as this person would.`,
  ]
    .filter(Boolean)
    .join("\n");
}
