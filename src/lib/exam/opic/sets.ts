import type { Angle } from "./bank.ts";
import { mockQuestions, type MockPlan } from "./mock.ts";
import type { Level } from "./question.ts";

/**
 * 회차가 정해진 모의고사 — 1회부터 차례로, 다섯 회씩 만들고 검수해 더한다(사용자 2026-12-31 · 2027-01-01 "총 100회 … 검수해가면서 추가").
 * 적은 회차로 나올 수 있는 상황을 많이 덮게 고른다. 겹침 기준은 아래 셋(sets.test.ts가 지킴).
 * 15문항이라 난이도 3~6만. 14~15번은 난이도에 따라 둘 중 하나, 나머지는 난이도와 상관없이 같다.
 * 설문 주제는 많이 고르는 것(SET_SURVEY)에서만 나온다. 다음 회차 초안과 덮은 비율: scripts/opic-sets/draft.ts — 읽고 고친 뒤 여기에 붙인다.
 */

type Combo = MockPlan["combos"][number];
export type MockSet = { play: MockPlan["play"]; combos: readonly [Combo, Combo, Combo]; low: Combo; high: Combo };

export const SET_SURVEY = ["home", "movies", "shows", "parks", "cafes", "shopping", "music", "walking", "beach", "domestic", "abroad", "staycation"] as const;

const combo = (topic: string, ...angles: Angle[]): Combo => ({ topic, angles });

export const MOCK_SETS: readonly MockSet[] = [
  { play: { id: "bank", problem: 0, asks: ["what to bring", "any fees", "how long it takes"] }, combos: [combo("restaurants", "D1", "P2", "P3"), combo("parks", "D1", "R2", "P1"), combo("health", "D3", "R2", "C1")], low: combo("phones", "D3", "Q1"), high: combo("domestic", "C1", "I1") },
  { play: { id: "borrowdevice", problem: 1, asks: ["how to use it", "the battery", "what to be careful about"] }, combos: [combo("cafes", "D1", "R2", "P1"), combo("internet", "D4", "P1", "P3"), combo("family", "D4", "R2", "C2")], low: combo("movies", "D3", "Q1"), high: combo("jobs", "C1", "I1") },
  { play: { id: "tickets", problem: 0, asks: ["show times", "seats", "prices"] }, combos: [combo("recycling", "D3", "C1", "P4"), combo("music", "R2", "P1", "P3"), combo("freetime", "D4", "R2", "P3")], low: combo("transport", "D3", "Q1"), high: combo("abroad", "C2", "I1") },
  { play: { id: "purchase", problem: 1, asks: ["sizes", "colors", "delivery"] }, combos: [combo("phones", "D4", "R2", "C1"), combo("holidays", "D3", "R3", "P5"), combo("beach", "D1", "R1", "C1")], low: combo("chores", "D3", "Q1"), high: combo("environment", "C1", "I1") },
  { play: { id: "meetup", problem: 1, asks: ["what time to meet", "the place", "what to bring"] }, combos: [combo("festivals", "D1", "R3", "P2"), combo("cafes", "D4", "R1", "C1"), combo("shows", "R1", "P1", "P3")], low: combo("food", "D4", "Q1"), high: combo("calls", "C2", "I1") },
  { play: { id: "clinic", problem: 1, asks: ["open times", "how to prepare", "how long it takes"] }, combos: [combo("domestic", "D4", "R1", "P1"), combo("nature", "D1", "R2", "P3"), combo("movies", "D4", "R1", "P3")], low: combo("home", "D1", "Q1"), high: combo("music", "C1", "I3") },
  { play: { id: "restaurantorder", problem: 0, asks: ["the most popular dishes", "the prices", "how long it takes"] }, combos: [combo("staycation", "D2", "R2", "P3"), combo("abroad", "D1", "R2", "P2"), combo("furniture", "D3", "P2", "P4")], low: combo("library", "D1", "Q1"), high: combo("citycountry", "C1", "I1") },
  { play: { id: "hotelbooking", problem: 1, asks: ["the price", "breakfast", "check-in time"] }, combos: [combo("neighborhood", "D1", "R2", "P3"), combo("beach", "D4", "R2", "P2"), combo("walking", "D1", "R1", "P4")], low: combo("restaurants", "D4", "Q1"), high: combo("movies", "C1", "I1") },
  { play: { id: "carrental", problem: 1, asks: ["the kinds of cars they have", "insurance", "where to return the car"] }, combos: [combo("home", "R2", "P3", "C1"), combo("shopping", "D1", "P2", "P3"), combo("weather", "D3", "P2", "P3")], low: combo("music", "D3", "Q1"), high: combo("banks", "C1", "I3") },
  { play: { id: "restaurantbooking", problem: 2, asks: ["the menu", "the number of people they can seat", "parking"] }, combos: [combo("hotels", "D1", "P2", "P3"), combo("shows", "D3", "C1", "P2"), combo("nature", "D3", "R3", "C2")], low: combo("cafes", "D2", "Q1"), high: combo("gatherings", "C1", "I2") },
  { play: { id: "trainticket", problem: 0, asks: ["the train times", "the price", "the seats"] }, combos: [combo("domestic", "D1", "R2", "P5"), combo("hair", "D1", "R1", "C1"), combo("family", "D2", "R1", "P2")], low: combo("calls", "D3", "Q1"), high: combo("parks", "C1", "I2") },
  { play: { id: "housesit", problem: 2, asks: ["what you need to do", "the keys", "how to reach her"] }, combos: [combo("staycation", "D4", "R1", "C1"), combo("banks", "D1", "R3", "P3"), combo("transport", "R1", "P3", "P4")], low: combo("plans", "D3", "Q1"), high: combo("internet", "C1", "I1") },
  { play: { id: "haircut", problem: 0, asks: ["open times", "how long it takes", "the styles they can do"] }, combos: [combo("clothes", "R2", "P3", "C1"), combo("movies", "R2", "P1", "P2"), combo("restaurants", "D3", "R2", "C1")], low: combo("gatherings", "D3", "Q1"), high: combo("holidays", "C1", "I1") },
  { play: { id: "cafeorder", problem: 1, asks: ["the menu", "how much time they need", "delivery"] }, combos: [combo("shopping", "D4", "R1", "C1"), combo("freetime", "D2", "R3", "C1"), combo("recycling", "D1", "R1", "P2")], low: combo("beach", "D2", "Q1"), high: combo("neighborhood", "C2", "I1") },
  { play: { id: "gym", problem: 1, asks: ["opening hours", "classes", "the price"] }, combos: [combo("jobs", "D3", "R3", "P3"), combo("parks", "R1", "P2", "P3"), combo("calls", "R2", "P1", "C1")], low: combo("banks", "D2", "Q1"), high: combo("chores", "C1", "I1") },
];

/** 고른 난이도로 이 회차를. 난이도를 다시 골라도 이미 정해진 문항은 그대로, 14~15번만 바뀐다. */
export function setPlan(set: MockSet, level: Level): MockPlan {
  return { level, play: set.play, combos: [...set.combos], final: level <= 4 ? set.low : set.high };
}

/** 겹침 기준 — 같은 질문은 앞 15회, 같은 롤플레이 상황은 앞 10회, 같은 상황의 같은 문제는 앞 25회에 없어야 한다. 묶음 셋의 질문이 통째로 같은 것은 어디에도 없다. */
export const QUESTION_GAP = 15;
export const PLAY_GAP = 10;
export const PROBLEM_GAP = 25;

/** 이 회차에 나오는 문항 id 모두(난이도에 따라 갈리는 14~15번 둘 다, 자기소개 빼고). */
export const setQuestionIds = (set: MockSet): string[] =>
  [...new Set(([3, 5] as const).flatMap((level) => mockQuestions(setPlan(set, level)).slice(1).map((one) => one.id)))];
export const problemKey = (set: MockSet): string => `${set.play.id}:S${set.play.problem + 1}`;
export const comboKey = (one: Combo): string => `${one.topic}:${[...one.angles].sort().join()}`;

/** 다음 회차에 나오면 안 되는 것 — 롤플레이 문항은 PLAY_GAP · PROBLEM_GAP으로 따로 센다. */
export function near(before: readonly MockSet[]): { questions: string[]; plays: string[]; problems: string[] } {
  return {
    questions: before.slice(-QUESTION_GAP).flatMap((set) => setQuestionIds(set).filter((id) => !id.startsWith(`${set.play.id}:`))),
    plays: before.slice(-PLAY_GAP).map((set) => set.play.id),
    problems: before.slice(-PROBLEM_GAP).map(problemKey),
  };
}
