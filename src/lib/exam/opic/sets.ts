import type { Angle } from "./bank.ts";
import type { MockPlan } from "./mock.ts";
import type { Level } from "./question.ts";

/**
 * 회차가 정해진 모의고사 — 1회부터 차례로(사용자 2026-12-31 "일단 5개씩 제작검수해가면서"). 회차끼리 같은 질문이 없다(sets.test.ts).
 * 15문항이라 난이도 3~6만. 14~15번은 난이도에 따라 둘 중 하나, 나머지는 난이도와 상관없이 같다.
 * 설문 주제는 많이 고르는 것(SET_SURVEY)에서만 나온다. 다음 회차 초안: scripts/opic-sets/draft.ts — 읽고 고친 뒤 여기에 붙인다.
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
];

/** 고른 난이도로 이 회차를. 난이도를 다시 골라도 이미 정해진 문항은 그대로, 14~15번만 바뀐다. */
export function setPlan(set: MockSet, level: Level): MockPlan {
  return { level, play: set.play, combos: [...set.combos], final: level <= 4 ? set.low : set.high };
}
