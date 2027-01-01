import { situationOf, type Model, type Situation, type Study } from "./study.ts";

/** 스크립트 자료 — 시험에 자주 나오는 상황부터(situations.json). 커서 처음 쓸 때 받고 들고 있는다. */
export type StudyData = Study & { /** 먼저 볼 것. */ first: Model[] };

/** 시험에 자주 나오는 상황부터. */
const byShare = (models: readonly Model[], table: Record<string, Situation>): Model[] => {
  const share = (model: Model) => table[situationOf(model.id)]?.share ?? 0;
  return [...models].sort((a, b) => share(b) - share(a));
};

let loaded: StudyData | null = null;
/** 이미 받았으면 그것. */
export const studyNow = (): StudyData | null => loaded;
export async function loadStudy(): Promise<StudyData> {
  if (loaded) return loaded;
  const [data, table] = await Promise.all([import("./study.json"), import("./situations.json")]);
  const study = data.default as Study;
  const situations = table.default as Record<string, Situation>;
  const models = byShare(study.models, situations);
  return (loaded = { ...study, models, first: models.filter((model) => situations[situationOf(model.id)]?.first === 0) });
}

/** 그 질문에 답하는 스크립트 — 같은 질문, 없으면 같은 상황. */
export const modelFor = (data: StudyData, questionId: string): Model | null =>
  data.models.find((model) => model.id === questionId) ?? data.models.find((model) => situationOf(model.id) === situationOf(questionId)) ?? null;
