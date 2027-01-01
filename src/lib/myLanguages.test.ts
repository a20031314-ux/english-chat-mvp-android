import assert from "node:assert/strict";
import test from "node:test";
import { persistTargetLanguage, readStoredTargetLanguage } from "./learningLanguages.ts";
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

test("while other languages are hidden, only English is offered", () => {
  assert.deepEqual(offeredLanguages(false), ["en"]);
  assert.equal(offeredLanguages(true).length, 14);
});

test("while hidden everyone learns English, and the language someone had is not overwritten", () => {
  const rows = new Map([["appTargetLanguage", "ja"]]);
  const localStorage = { getItem: (key: string) => rows.get(key) ?? null, setItem: (key: string, value: string) => void rows.set(key, value) };
  (globalThis as { window?: unknown }).window = { localStorage };
  try {
    assert.equal(readStoredTargetLanguage(), "en");
    persistTargetLanguage("en");
    assert.equal(rows.get("appTargetLanguage"), "ja");
    process.env.NEXT_PUBLIC_ALL_LANGUAGES = "1";
    assert.equal(readStoredTargetLanguage(), "ja");
    delete process.env.NEXT_PUBLIC_ALL_LANGUAGES;
    // 처음 온 사람은 영어가 적힌다.
    rows.clear();
    persistTargetLanguage("en");
    assert.equal(rows.get("appTargetLanguage"), "en");
  } finally {
    delete process.env.NEXT_PUBLIC_ALL_LANGUAGES;
    delete (globalThis as { window?: unknown }).window;
  }
});
