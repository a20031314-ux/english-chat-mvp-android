import type { Level } from "./question.ts";
import { situationOf, type Model, type Situation, type Study } from "./study.ts";

/** 스크립트 자료 불러오기와, 시험에서 만난 질문에 맞는 스크립트 찾기. 자료가 커서 쓸 때 한 번만 읽는다. */

/** 스크립트 자료 — 시험에 자주 나오는 상황부터. */
export type Scripts = Study & { /** 먼저 볼 것. */ first: Model[] };
let bundled: Scripts | null = null;

/** 이미 읽어 둔 자료. */
export const scriptsNow = (): Scripts | null => bundled;

export async function loadStudy(): Promise<Scripts> {
  if (bundled) return bundled;
  const [loaded, table] = await Promise.all([import("./study.json"), import("./situations.json")]);
  const study = loaded.default as Study;
  const situations = table.default as Record<string, Situation>;
  const share = (model: Model) => situations[situationOf(model.id)]?.share ?? 0;
  const models = [...study.models].sort((a, b) => share(b) - share(a));
  return (bundled = { ...study, models, first: models.filter((model) => situations[situationOf(model.id)]?.first === 0) });
}

/** 이 질문의 스크립트 — 그 질문에 쓴 것이 먼저, 없으면 같은 상황(주제 × 유형)의 것. */
export const modelFor = (models: readonly Model[], questionId: string): Model | null =>
  models.find((model) => model.id === questionId) ?? models.find((model) => situationOf(model.id) === situationOf(questionId)) ?? null;

/** 고른 난이도에서 먼저 펼 등급(0 IM2 · 1 IH · 2 AL). */
export const gradeFor = (level: Level): number => Math.max(0, level - 4);
