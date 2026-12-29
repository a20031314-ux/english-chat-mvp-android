import { ROLEPLAYS, TOPICS, type Angle, type Topic } from "./bank.ts";

/**
 * 짧은 진단 — 다섯 문항(묘사 · 과거 경험 · 비교 · 롤플레이 문제 해결 · 돌발 주제), 유형마다 하나씩.
 * 등급을 가르는 것(문장으로 이어 가기 · 과거 이야기 · 견주기 · 돌발 상황 풀기 · 낯선 주제)을 한 번씩 본다.
 * 순수 모듈(화면·서버·테스트가 같이 씀).
 */

/** 진단은 앞의 다섯만, 모의고사(mock.ts)는 surprise 말고 모두 쓴다. */
export type Kind = "describe" | "past" | "compare" | "solve" | "surprise" | "intro" | "routine" | "ask" | "issue";
export type Question = { id: string; kind: Kind; text: string };

/** 스스로 고른 말하기 수준 1~6. 1~2는 쉬운 질문. */
export type Level = 1 | 2 | 3 | 4 | 5 | 6;
export const LEVELS: readonly Level[] = [1, 2, 3, 4, 5, 6];

/** 설문 없이 묻는 진단이라 누구나 말할 수 있는 주제만. */
const COMMON = ["home", "movies", "shopping", "parks", "cafes", "music", "cooking", "domestic"];
const SURPRISE = ["recycling", "transport", "banks", "weather", "phones", "health", "holidays", "restaurants", "chores", "clothes", "furniture"];

type Slot = { kind: Kind; from: readonly string[]; angles: readonly Angle[] };

/** 난이도마다 문항 넷의 자리(롤플레이는 따로). 쉬운 질문에는 비교가 없어 습관을 묻고, 높은 난이도의 돌발은 사회 이야기까지. */
export function slotsFor(level: Level): Slot[] {
  const easy = level <= 2;
  return [
    { kind: "describe", from: COMMON, angles: ["D1", "D3", "D4"] },
    { kind: "past", from: COMMON, angles: ["P2", "P3"] },
    { kind: "compare", from: COMMON, angles: easy ? ["R1", "R2"] : ["C1"] },
    { kind: "surprise", from: SURPRISE, angles: easy ? ["D3", "R1"] : level <= 4 ? ["D3", "R3"] : ["I1", "I2"] },
  ];
}

function spoken(topic: Topic, text: string): string {
  return `Let's talk about ${topic.say}. ${text}`;
}

function shuffled<T>(list: readonly T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** 진단 한 번의 다섯 문항. `recent`(최근에 낸 문항 id)는 남는 것이 있는 한 피한다. 한 번 안에서 주제는 겹치지 않는다. */
export function pickDiagnosis(level: Level, recent: readonly string[] = [], random: () => number = Math.random): Question[] {
  const easy = level <= 2;
  const seen = new Set(recent);
  const used = new Set<string>();
  const picked: Question[] = [];
  for (const slot of slotsFor(level)) {
    const options = TOPICS.filter((topic) => slot.from.includes(topic.id) && !used.has(topic.id)).flatMap((topic) =>
      slot.angles.flatMap((angle) => {
        const text = (easy ? topic.easy : topic.full)[angle];
        return text ? [{ topic, question: { id: `${topic.id}:${angle}`, kind: slot.kind, text: spoken(topic, text) } }] : [];
      }),
    );
    const order = shuffled(options, random);
    const choice = order.find((option) => !seen.has(option.question.id)) ?? order[0]!;
    used.add(choice.topic.id);
    picked.push(choice.question);
  }
  const scenes = ROLEPLAYS.filter((play) => !play.overlaps.some((topic) => used.has(topic))).flatMap((play) =>
    play.problems.map((problem, index) => ({
      id: `${play.id}:S${index + 1}`,
      kind: "solve" as const,
      text: easy
        ? `Here is a situation. ${play.easyScene} ${problem.easy} Call ${play.who}. Say what the problem is, and ask for help.`
        : `Here is a situation for you to act out. ${play.scene} ${problem.full} Call ${play.who}, explain what happened, and suggest two or three ways to solve the problem.`,
    })),
  );
  const order = shuffled(scenes, random);
  const solve = order.find((scene) => !seen.has(scene.id)) ?? order[0]!;
  // 실제 시험처럼 롤플레이가 돌발 앞.
  return [...picked.slice(0, 3), solve, picked[3]!];
}

/** 난이도마다 예시 한 줄 — 내 수준을 고를 때 들어 보는 말. */
export const LEVEL_SAMPLES: Record<Level, string> = {
  1: "Yes. Coffee. Good.",
  2: "My name is Sora. I like music. My house is small.",
  3: "I go to work by bus. It takes thirty minutes. I usually listen to music.",
  4: "On weekends I meet my friends, and we usually have lunch together because everyone is busy on weekdays.",
  5: "Last month I moved to a new place, so I had to buy a lot of things. It was tiring, but I enjoyed choosing the furniture.",
  6: "When my flight was cancelled, I ended up spending the night at the airport, which turned out to be more fun than I had expected.",
};
