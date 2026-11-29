/**
 * Languagebank 홈 카드(2026-11-29): 퀴즈가 걷는 구간(vocabLevel pickLevelWords)에서
 * 넘겨 보기 한 판. 알아요·자주 쓴 말은 넣지 않는다. 맞힘으로 세지 않는 것은 넘겨 보기(bankFlip.ts)가 지킨다.
 */
import { FLIP_MAX, startFlip } from "./bankFlip.ts";
import type { Circle } from "./circle.ts";
import { levelOf, pickLevelWords } from "./vocabLevel.ts";

export function homeFlipWords(input: {
  /** 빈도 순 열쇠(w|낱말). */
  ranked: readonly string[];
  circle: Circle;
  stage: number;
  cuts: readonly number[];
  known: (key: string) => boolean;
  /** 자주 쓴 말처럼 이 카드에 올리지 않을 열쇠. */
  skip?: ReadonlySet<string>;
}): string[] {
  const level = levelOf(input.circle, input.stage, input.cuts);
  const keys = pickLevelWords(input.circle, level, {
    n: FLIP_MAX,
    ranked: input.ranked,
    cuts: input.cuts,
    usable: () => true,
    known: input.known,
    skip: input.skip,
  });
  const words = keys.filter((key) => key.startsWith("w|")).map((key) => key.slice(2));
  return startFlip(words, () => "new").queue;
}
