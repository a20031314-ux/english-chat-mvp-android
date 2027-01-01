import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { loadBank } from "../curriculum/vocabBank.ts";
import { advanceWord, deckOf, nextWord, wordDue, wordItem, wordLevel, type WordStates } from "./words.ts";

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const deck = deckOf(json("./words-toeic.json"), await loadBank("en"), json("../curriculum/word-sentences/en.json"), json("../curriculum/dictionary/en-gloss.json"));
const day = (n: number, hour = 10) => new Date(2027, 0, n, hour).getTime();

test("처음 맞히면 7일 뒤 한 번 더, 틀리면 다른 날 세 번", () => {
  let one = advanceWord(undefined, true, day(1));
  assert.ok(wordLevel(one) === "learning" && wordDue(one) === day(8, 0));
  assert.equal(wordLevel(advanceWord(one, true, day(7))), "learning", "7일이 안 됨");
  one = advanceWord(one, true, day(8));
  assert.ok(wordLevel(one) === "sure" && wordDue(one) === new Date(2027, 1, 7).getTime());
  one = advanceWord(one, false, day(40));
  one = advanceWord(one, true, day(40, 12));
  assert.equal(one[0], 3, "틀린 날은 세지 않음");
  one = advanceWord(one, true, day(41));
  one = advanceWord(one, true, day(42));
  assert.equal(wordLevel(advanceWord(one, true, day(48))), "learning");
  assert.equal(wordLevel(advanceWord(one, true, day(49))), "sure");
});

test("틀린 단어는 다른 단어 셋 뒤에 다시, 때가 된 것이 새 단어보다 먼저", () => {
  const words = deck.slice(0, 12);
  const states: WordStates = {};
  let now = day(1);
  const answer = (right: boolean) => {
    const word = nextWord(words, states, (now += 1000))!;
    states[word.w] = advanceWord(states[word.w], right, now);
    return word.w;
  };
  const missed = answer(false);
  for (let n = 0; n < 3; n += 1) assert.notEqual(answer(true), missed);
  assert.equal(answer(true), missed);
  assert.notEqual(answer(true), missed);
  assert.equal(nextWord(words, states, day(2))!.w, missed);
});

test("범위의 단어 모두 — 보기 넷이 서로 다르고, 정답이 하나뿐이고, 관사로 새지 않음", () => {
  const words = deck;
  assert.ok(words.length > 2200, String(words.length));
  for (const word of words)
    for (const left of [0, 1]) {
      const item = wordItem(words, word, [left, 0, 0, 1]);
      assert.equal(new Set(item.options.map((one) => one.toLowerCase())).size, 4, word.w);
      assert.equal(item.options[item.answer]!.toLowerCase(), word.w.toLowerCase());
      assert.equal(item.text.split("____").length, 2);
      assert.ok(item.ko);
      if (/\ban? ____/i.test(item.text)) assert.equal(new Set(item.options.map((one) => /^[aeiou]/i.test(one))).size, 1, word.w);
    }
});
