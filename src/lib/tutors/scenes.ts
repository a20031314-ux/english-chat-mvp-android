import type { Cast } from "../roleplay/cast.ts";

/** 상황 하나 — 글은 앱 언어, 첫마디(open)만 학습 언어. */
export type TutorScene = { id: string; title: string; scene: string; facts?: string; goals: string[]; open: string; me?: string };

/** 한 번 해 본 상황의 이름(studied.ts) — id는 목록에서의 차례라 튜터마다 달라서, 제목과 첫마디로. */
export function sceneStudyId(scene: Pick<TutorScene, "title" | "open">): string {
  let hash = 0;
  for (let at = 0; at < scene.open.length; at += 1) hash = (hash * 31 + scene.open.charCodeAt(at)) >>> 0;
  return `${scene.title}|${hash.toString(36)}`;
}

/** 모델이 만들 상황의 지시. 상대가 누구인지에서만 나오게 한다 — 예시를 넣지 않는다(베낀다). */
export function scenesPrompt(cast: Cast, languages: { target: string; ui: string }): string {
  return `Someone learning ${languages.target} will role-play a phone or face-to-face talk with this person.
The person: ${cast.name}${cast.role ? `, who is to them: ${cast.role}` : ", easy company they just enjoy talking with"}.${cast.me ? `\nThe learner is: ${cast.me}.` : ""}${cast.about ? `\nAbout the person: ${cast.about}` : ""}

Write six different situations that would really happen between exactly these two people. Each comes from who they are to each other, not from a general list. Vary what the learner has to do: ask, explain, agree on something, turn something down, sort out a problem, just talk. Nothing sexual, no crime, no self-harm, no romance with anyone under 18.

For each:
- "title": what the learner does, a short noun phrase, in ${languages.ui}
- "scene": where they are and what is going on, one short sentence, in ${languages.ui}
- "goals": two short things the learner tries to do, in ${languages.ui}
- "open": the person's first words to the learner, one or two natural spoken sentences, in ${languages.target}

Reply as JSON only: {"scenes": [{"title": "", "scene": "", "goals": ["", ""], "open": ""}]}`;
}

const text = (raw: unknown, max: number) => (typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** 모델이나 저장소에서 온 상황 목록을 읽는다. 첫마디가 없는 것은 버린다. */
export function readScenes(raw: string): TutorScene[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  const rows = (parsed as { scenes?: unknown } | null)?.scenes;
  if (!Array.isArray(rows)) return [];
  return rows
    .flatMap((row, index): TutorScene[] => {
      const one = (row ?? {}) as Record<string, unknown>;
      const title = text(one.title, 60);
      const scene = text(one.scene, 200);
      const open = text(one.open, 240);
      const goals = Array.isArray(one.goals) ? one.goals.map((goal) => text(goal, 80)).filter(Boolean).slice(0, 3) : [];
      return title && scene && open && goals.length ? [{ id: `made${index}`, title, scene, goals, open }] : [];
    })
    .slice(0, 6);
}
