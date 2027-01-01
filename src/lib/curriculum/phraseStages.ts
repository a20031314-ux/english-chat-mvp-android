import { ladderFor } from "./stages/index.ts";
import { EXTENDED_STAGE } from "./vocabBank.ts";

/**
 * 표현의 단계(1~5, 6 = 확장) — 낱말은 많이 쓰는 순위로 정하지만(stageOfRank) 표현은 순위가 없어 하나씩 판단해 적어 둔다(dictionary/en-phrase-stages.json).
 * 단계 수업이 가르치는 표현은 그 단계(stages/en.ts). 저절로 더해진 표현처럼 적힌 것이 없으면 확장.
 */
const LOADERS: Record<string, () => Promise<{ default: Record<string, string[]> }>> = {
  en: () => import("./dictionary/en-phrase-stages.json", { with: { type: "json" } }),
};

export async function loadPhraseStages(language: string): Promise<(phrase: string) => number> {
  const load = LOADERS[language];
  const written = load ? (await load()).default : {};
  const at = new Map(Object.entries(written).flatMap(([stage, phrases]) => phrases.map((one) => [one, Number(stage)] as const)));
  for (const stage of ladderFor(language)?.stages ?? []) for (const one of stage.expressions) at.set(one.toLocaleLowerCase(), stage.order);
  return (phrase) => at.get(phrase) ?? at.get(phrase.toLocaleLowerCase()) ?? EXTENDED_STAGE;
}
