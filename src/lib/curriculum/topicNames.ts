import type { UICopy } from "../copy.ts";
import type { TOPICS } from "./vocabBank.ts";

/** 단어 묶음 주제(vocabBank.ts TOPICS)의 화면 이름 — 사전과 단어 묶음이 같이 쓴다. */
export const topicNames = (ui: UICopy): Record<(typeof TOPICS)[number], string> => ({
  people: ui.topicPeople, food: ui.topicFood, home: ui.topicHome, work: ui.topicWork, health: ui.topicHealth, travel: ui.topicTravel, shopping: ui.topicShopping,
  time: ui.topicTime, feelings: ui.topicFeelings, actions: ui.topicActions, describing: ui.topicDescribing, nature: ui.topicNature, society: ui.topicSociety, function: ui.topicFunction,
});
