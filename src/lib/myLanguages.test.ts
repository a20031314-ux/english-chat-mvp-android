import assert from "node:assert/strict";
import test from "node:test";
import { offeredLanguages, parseMyLanguages, toggleMyLanguage } from "./myLanguages.ts";

test("the current language is always in the list, first when it was missing", () => {
  assert.deepEqual(parseMyLanguages(null, "ja"), ["ja"]);
  assert.deepEqual(parseMyLanguages('["es","th"]', "ja"), ["ja", "es", "th"]);
  assert.deepEqual(parseMyLanguages('["es","th"]', "th"), ["es", "th"]);
});

test("broken or unknown values are dropped", () => {
  assert.deepEqual(parseMyLanguages("not json", "en"), ["en"]);
  assert.deepEqual(parseMyLanguages('["xx","es","es",3]', "en"), ["en", "es"]);
});

test("toggling adds and removes, but never the current or the last language", () => {
  assert.deepEqual(toggleMyLanguage(["ko"], "zh", "ko"), ["ko", "zh"]);
  assert.deepEqual(toggleMyLanguage(["ko", "zh"], "zh", "ko"), ["ko"]);
  assert.deepEqual(toggleMyLanguage(["ko", "zh"], "ko", "ko"), ["ko", "zh"]);
  assert.deepEqual(toggleMyLanguage(["ar"], "ar", "ar"), ["ar"]);
});

test("while other languages are hidden, only English and what someone already learns is offered", () => {
  // 새로 온 사람: 영어만.
  assert.deepEqual(offeredLanguages([], [], [], false), ["en"]);
  // 내 목록 · 이 폰의 학습 기록 · 계정 프로필, 어디에 남아 있어도 이어 간다.
  assert.deepEqual(offeredLanguages(["ja"], [], [], false), ["en", "ja"]);
  assert.deepEqual(offeredLanguages(["en"], ["logbank.v1.th", "quizCircle.v1.es", "appUiLocale", "guide.v5.ko"], [], false), ["en", "es", "th"]);
  assert.deepEqual(offeredLanguages(["en"], [], ["zh", "xx"], false), ["en", "zh"]);
  // 앱 언어나 시험 기록은 배우던 언어로 보지 않는다.
  assert.deepEqual(offeredLanguages(["en"], ["examSolved.v1.toeic", "exprCards.v2.ja.ko.1"], [], false), ["en"]);
  // 다시 열면 모두.
  assert.equal(offeredLanguages([], [], [], true).length, 14);
});
