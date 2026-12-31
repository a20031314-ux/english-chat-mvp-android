/** 오픽 문항과 말하기 수준 — 모의고사(mock.ts)와 연습(drill.ts)이 같이 쓴다(순수 모듈). */

export type Kind = "describe" | "past" | "compare" | "solve" | "intro" | "routine" | "ask" | "issue";
export type Question = { id: string; kind: Kind; text: string };

/** 롤플레이처럼 상황을 주는 문항인가(mock.ts·drill.ts·study.json의 첫마디). */
export const isSituation = (text: string): boolean => text.startsWith("Here is a situation");

/** 스스로 고른 말하기 수준 1~6. 1~2는 쉬운 질문. */
export type Level = 1 | 2 | 3 | 4 | 5 | 6;
export const LEVELS: readonly Level[] = [1, 2, 3, 4, 5, 6];

/** 난이도마다 예시 한 줄 — 내 수준을 고를 때 들어 보는 말. */
export const LEVEL_SAMPLES: Record<Level, string> = {
  1: "Yes. Coffee. Good.",
  2: "My name is Sora. I like music. My house is small.",
  3: "I go to work by bus. It takes thirty minutes. I usually listen to music.",
  4: "On weekends I meet my friends, and we usually have lunch together because everyone is busy on weekdays.",
  5: "Last month I moved to a new place, so I had to buy a lot of things. It was tiring, but I enjoyed choosing the furniture.",
  6: "When my flight was cancelled, I ended up spending the night at the airport, which turned out to be more fun than I had expected.",
};
