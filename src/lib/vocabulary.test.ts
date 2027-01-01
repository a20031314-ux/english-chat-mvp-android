import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import { dropLine, keepVocabulary, loadVocabulary, saveVocabularyWords, saveWithLine, vocabularyKey, type SavedLine } from "./vocabulary.ts";
import { readMarks } from "./exam/marks.ts";

const phone = new Map<string, string>();
beforeEach(() => {
  phone.clear();
  const storage = { getItem: (key: string) => phone.get(key) ?? null, setItem: (key: string, value: string) => void phone.set(key, value), removeItem: (key: string) => void phone.delete(key) };
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
  (globalThis as unknown as { window: unknown }).window = { localStorage: storage };
});

const line = (text: string, at: number, word: string): SavedLine => ({ text, mark: [text.indexOf(word), text.indexOf(word) + word.length], ko: "뜻", at, from: { at: "read", id: "aesop-1", s: 3, title: "Aesop" } });
const kept = () => loadVocabulary();

test("저장한 단어에 읽던 문장이 예문으로 남고, 다른 문장에서 또 저장하면 더해짐", () => {
  const race = { word: "race", gloss: "경주" };
  keepVocabulary(saveWithLine(kept(), race, "en", line("Shall we race?", 10, "race")));
  keepVocabulary(saveWithLine(kept(), race, "en", line("Plodding wins the race.", 20, "race")));
  keepVocabulary(saveWithLine(kept(), race, "en", line("Shall we race?", 30, "race")));
  const [one, ...rest] = kept();
  assert.equal(rest.length, 0);
  assert.deepEqual(one!.lines!.map((row) => [row.text, row.at]), [["Shall we race?", 30], ["Plodding wins the race.", 20]]);
  assert.deepEqual(one!.lines![0]!.from, { at: "read", id: "aesop-1", s: 3, title: "Aesop" });
  assert.equal(one!.lines![1]!.text.slice(...one!.lines![1]!.mark!), "race");
});

test("문장만 바뀌어도 계정에 보낼 표시가 남음, 안 바뀐 단어는 그대로", () => {
  keepVocabulary(saveVocabularyWords([], [{ word: "race", gloss: "경주" }, { word: "nap", gloss: "낮잠" }], "en"));
  const before = { ...readMarks().rows };
  keepVocabulary(saveWithLine(kept(), { word: "race", gloss: "경주" }, "en", line("Shall we race?", 10, "race")));
  const after = readMarks().rows;
  const key = (word: string) => vocabularyKey({ word, languageCode: "en" });
  assert.ok(after[key("race")]! > before[key("race")]!);
  assert.equal(after[key("nap")], before[key("nap")]);
});

test("문장을 빼면 — 문장과 함께 저장한 단어는 마지막 문장과 함께 지워지고, 먼저 저장해 둔 단어는 남음", () => {
  // 띄어쓰기 없는 언어와 영어 아닌 라틴 언어에서도 단어와 문장이 그대로.
  const ja = saveWithLine([], { word: "競走", gloss: "경주" }, "ja", line("私と競走しましょう。", 10, "競走"));
  assert.equal(ja[0]!.lines![0]!.text.slice(...ja[0]!.lines![0]!.mark!), "競走");
  const two = saveWithLine(ja, { word: "競走", gloss: "경주" }, "ja", line("競走が始まった。", 20, "競走"));
  const left = dropLine(two, "競走", "ja", "私と競走しましょう。");
  assert.deepEqual(left[0]!.lines!.map((row) => row.at), [20]);
  assert.deepEqual(dropLine(left, "競走", "ja", "競走が始まった。"), []);

  const old = saveVocabularyWords([], [{ word: "corazón", gloss: "마음" }], "es");
  const more = saveWithLine(old, { word: "corazón", gloss: "마음" }, "es", line("Cantaba de corazón.", 5, "corazón"));
  const back = dropLine(more, "corazón", "es", "Cantaba de corazón.");
  assert.equal(back.length, 1);
  assert.equal(back[0]!.lines, undefined);
  assert.equal(dropLine(more, "corazón", "en", "Cantaba de corazón.").length, 1);
});

test("영상에서 저장한 표현은 그 영상의 줄로 돌아갈 곳을 지님", () => {
  const from = { at: "scene" as const, id: "2-10-1", s: 4, title: "I wish I could, but I can't" };
  keepVocabulary(saveWithLine([], { word: "I wish I could, but I can't", gloss: "그러고 싶지만 안 돼" }, "en", { text: "I wish I could, but I can't.", mark: [0, 27], at: 5, from }));
  assert.deepEqual(loadVocabulary()[0]!.lines![0]!.from, from);
});
