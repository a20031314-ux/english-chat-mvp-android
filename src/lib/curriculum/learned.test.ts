import assert from "node:assert/strict";
import { test } from "node:test";
import { itemsOf, noteSolved } from "../exam/items.ts";
import { grammarOfPoint } from "./grammarBook/en.ts";
import { learnedOn, noteOpened, solvedCards } from "./learned.ts";

const store = new Map<string, string>();
globalThis.localStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) } as unknown as Storage;

test("학습한 것 — 연 카드와 푼 문제가 묻는 것, 언어마다 따로, 때도 같이", async () => {
  assert.equal((await solvedCards()).size, 0);
  noteOpened("en", "w|apple");
  noteOpened("en", "e|no wonder");
  noteOpened("ja", "w|駅");
  noteOpened("es", "w|mañana");
  const item = itemsOf("toeic").find((one) => one.point === "passive")!;
  noteSolved("toeic", item.id, false);
  const solved = await solvedCards();
  for (const key of ["w|apple", "w|no wonder", grammarOfPoint("passive")!]) assert.ok(learnedOn("en", key, solved)?.last, key);
  assert.equal(learnedOn("en", "w|駅", solved), null);
  assert.ok(learnedOn("ja", "w|駅", solved)?.last);
  assert.ok(learnedOn("es", "w|mañana", solved)?.last);
  assert.equal(learnedOn("ja", grammarOfPoint("passive")!, solved), null);
});
