import type { TutorScene } from "./scenes.ts";
import { castOf, type MyTutor, type TutorType } from "./myTutors.ts";

/**
 * 넣어 둔 상대와 상황(public/tutors/ko.json) — 한국어 앱의 직업 52개와 상황 약 390개.
 * 글은 한국어, 첫마디만 영어라 상황은 한국어 앱에서 영어를 배울 때만 쓴다. 그 밖은 서버가 만든다(/api/roleplay/cast).
 */
/** [갈래, 할 일, 제목, 상대, 장면, 목표, 주요 내용, 영어 첫마디, 나?] */
type Row = readonly [string, number, string, string, string, string[], string, string, string?];
export type ReadyJob = { name: string; group: number; at: string; list: Row[] };
export type Ready = { groups: string[]; jobs: ReadyJob[]; all: Row[]; office: Row[]; shop: Row[]; interview: Row[]; travel: Row[]; daily: Row[]; people: Row[]; general: [Row[], Row[], Row[]] };

export const hasReadyPeople = (locale: string): boolean => locale === "ko";
export const hasReadyScenes = (locale: string, lang: string): boolean => locale === "ko" && lang === "en";

let loading: Promise<Ready> | null = null;
export function loadReady(): Promise<Ready> {
  loading ??= fetch("/tutors/ko.json").then((response) => {
    if (!response.ok) throw new Error(String(response.status));
    return response.json() as Promise<Ready>;
  });
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

const INTERVIEWER = "면접관";

/** 그 유형(과 직업)에서 만날 수 있는 상황 전부. */
function pool(ready: Ready, type: TutorType, job: string | undefined): Row[] {
  const mine = ready.jobs.find((one) => one.name === job);
  const at = mine?.at ?? "o";
  const work = () => [...(mine?.list ?? []), ...(at === "*" ? ready.shop : [...ready.all, ...(at === "o" ? ready.office : [])])];
  const people = (...kinds: string[]) => kinds.flatMap((kind) => ready.people.filter((row) => row[0] === kind));
  switch (type) {
    case "friend":
      return people("4", "7", "1", "0");
    case "love":
      return people("5", "6");
    case "near":
      return [...people("2"), ...ready.daily];
    case "work":
      return [...work().filter((row) => row[0] === "i"), ...people("3")];
    case "client":
      return work().filter((row) => row[0] !== "i");
    case "interview":
      return ready.interview.filter((row) => !row[0].startsWith("g") || Number(row[0].slice(1)) === mine?.group);
    case "travel":
      return ready.travel;
  }
}

/** 묶음 이름 — 고를 상대가 많은 유형만(이웃·동네, 여행지). */
const NEAR = ["집", "병원·약국", "은행·관공서", "가게·서비스", "학교", "아이·가족", "차·길", "전화·온라인", "긴급"];
const TRAVEL = ["공항·비행기", "교통", "숙소", "식당", "쇼핑", "관광", "문제·분실"];

/** 고를 상대 — 묶음마다. 묶음이 하나면 이름이 없다. */
export function readyPeople(ready: Ready, type: TutorType, job: string | undefined): { group: string; people: string[] }[] {
  if (type === "interview") return [{ group: "", people: [INTERVIEWER] }];
  const rows = pool(ready, type, job);
  const names = (list: readonly Row[]) => [...new Set(list.map((row) => row[3]))];
  if (type === "near") return [{ group: "이웃", people: names(rows.filter((row) => ready.people.includes(row))) }, ...NEAR.map((group, index) => ({ group, people: names(ready.daily.filter((row) => row[0] === String(index))) }))];
  if (type === "travel") return TRAVEL.map((group, index) => ({ group, people: names(rows.filter((row) => row[0] === String(index))) }));
  const people = names(rows);
  if (type === "client" && people.length < 3) for (const extra of ["새 고객", "거래처 담당자"]) if (!people.includes(extra)) people.push(extra);
  return [{ group: "", people }];
}

const sceneOf = (row: Row, id: string): TutorScene => ({ id, title: row[2], scene: row[4], goals: row[5], open: row[7], ...(row[6] ? { facts: row[6] } : {}), ...(row[8] ? { me: row[8] } : {}) });

/** 그 상대와 있을 법한 상황 — 그 상대의 것 먼저, 그 관계에서 늘 있는 것이 뒤에. 직접 적은 상대는 없음(서버가 만든다). */
export function readyScenes(ready: Ready, tutor: Pick<MyTutor, "id" | "type" | "job" | "role">): TutorScene[] | null {
  const base = tutor.id.startsWith("base-") && !tutor.role;
  const type = tutor.type ?? (base ? "friend" : undefined);
  if (!type) return null;
  const rows = pool(ready, type, tutor.job).filter((row) => (base ? row[0] === "4" : type === "interview" || row[3] === tutor.role));
  const done = new Set(rows.map((row) => row[1]));
  const general = type === "interview" ? [] : ready.general[type === "friend" || type === "love" ? 0 : type === "work" || type === "client" ? 1 : 2].filter((row) => !done.has(row[1]));
  return [...rows, ...general].map((row, index) => sceneOf(row, `ready${index}`));
}

/** 상황 없이 거는 통화의 첫마디. 없으면(영어 밖, 바꾸지 않은 기본 튜터) 그 언어의 원래 인사. */
export const helloOf = (tutor: MyTutor): string | undefined => (tutor.lang === "en" && castOf(tutor) ? HELLO[tutor.type ?? "own"] : undefined);

/** 상황 없이 통화할 때의 첫마디(영어) — 관계에 맞게. */
export const HELLO: Record<TutorType | "own", string> = {
  friend: "Hey, good to see you! What have you been up to?",
  love: "Hi! I was just thinking about you. How was your day?",
  near: "Oh, hi there. How are you doing today?",
  work: "Hey, do you have a minute? How is your day going?",
  client: "Hi, thanks for calling. How have things been on your side?",
  interview: "Hi, nice to meet you. Shall we just talk for a bit first?",
  travel: "Hi! Are you enjoying your trip so far?",
  own: "Hi, it's good to talk to you. How are you today?",
};
