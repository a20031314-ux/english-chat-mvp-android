import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import { noteLedger } from "./curriculum/logLedger.ts";
import { clearStudied, joinStudied, mergeStudied, noteAllStudied, noteStudied, studiedDay, studiedItems, studiedOn, studiedRows } from "./studied.ts";

const use = (data = new Map<string, string>()) => {
  const phone = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), removeItem: (key: string) => void data.delete(key) };
  Object.defineProperty(globalThis, "localStorage", { value: phone, configurable: true });
  return data;
};
beforeEach(() => void use());

test("처음과 마지막 때를 남기고, 언어마다 따로, 다시 열어도 남는다", () => {
  noteAllStudied([
    { kind: "word", id: "図書館", language: "ja", at: 5_000 },
    { kind: "word", id: "図書館", language: "ja", at: 9_000 },
    { kind: "word", id: "図書館", language: "ja", at: 2_000 },
    { kind: "word", id: "compañero", language: "es", at: 7_000 },
    { kind: "word", id: "constructor", at: 0 },
  ]);
  assert.deepEqual(studiedOn("word", "図書館", "ja"), { first: 2_000, last: 9_000 });
  assert.equal(studiedOn("word", "図書館", "zh"), null);
  assert.deepEqual(studiedOn("word", "compañero".normalize("NFD"), "es"), { first: 7_000, last: 7_000 });
  assert.deepEqual(studiedOn("word", "constructor"), { first: 0, last: 0 });
  assert.equal(studiedOn("word", "toString"), null);
  assert.deepEqual(studiedItems(7_000).map((one) => one.id), ["図書館", "compañero"]);
  const saved = (globalThis.localStorage as unknown as { getItem: (key: string) => string }).getItem("studied.v1");
  use(new Map([["studied.v1", saved]]));
  assert.deepEqual(studiedOn("word", "図書館", "ja"), { first: 2_000, last: 9_000 });
  clearStudied();
  assert.equal(studiedOn("word", "図書館", "ja"), null);
});

test("때를 알게 되면 모르던 것을 채운다", () => {
  assert.deepEqual(joinStudied({ a: [0, 0], b: [3, 9], x: "이상한 값" }, { a: [5, 5], b: [1, 4] }), { a: [5, 5], b: [1, 9] });
});

test("받은 줄에 이 폰에만 있던 것이 있으면 다시 보낼 줄로", () => {
  noteStudied("clip", "a");
  const [key, , value] = studiedRows()[0]!;
  assert.deepEqual(mergeStudied([[key, value]]), []);
  assert.deepEqual(mergeStudied([[key, {}]]), [key]);
  assert.deepEqual(mergeStudied([["d:nothing.en.1", { z: [1, 1] }]]), []);
});

test("퀴즈로 답한 것만 학습, 찾아본 것과 대화에서 쓴 것은 아니다", () => {
  const t = Math.floor(Date.now() / 1000);
  noteLedger("th", [
    { k: "w|ห้องสมุด", src: "quiz", r: "miss", t },
    { k: "w|บ้าน", src: "dict", r: "look", t },
    { k: "g|past", src: "chat", r: "used", t },
  ]);
  assert.deepEqual(studiedItems().map((one) => [one.kind, one.language, one.id, one.last]), [["word", "th", "ห้องสมุด", t * 1000]]);
});

test("날짜 글은 앱 언어로", () => {
  const now = new Date(2027, 0, 1, 0, 30).getTime();
  const day = (locale: string, ...at: [number, number, number, number?]) => studiedDay(new Date(...at).getTime(), locale, now);
  assert.equal(day("ko", 2027, 0, 1), "오늘");
  assert.equal(day("ko", 2026, 11, 31, 23), "어제");
  assert.equal(day("ko", 2026, 11, 30), "12월 30일");
  assert.equal(day("ko", 2025, 11, 30), "2025년 12월 30일");
  assert.equal(day("es", 2026, 11, 31), "ayer");
  assert.equal(day("ja", 2027, 0, 1), "今日");
  assert.equal(studiedDay(0, "ko", now), "");
});
