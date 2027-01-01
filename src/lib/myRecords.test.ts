import assert from "node:assert/strict";
import test from "node:test";
import { daysOf, findRecords, type RecordEntry } from "./myRecords.ts";

const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime();
const word = (title: string, when: number, sub = ""): RecordEntry<string> => ({ key: `w:${title}`, kind: "word", at: when, title, sub, open: title, many: { of: "word", open: "words" } });
const solved = (id: string, title: string, when: number, text: string): RecordEntry<string> => ({ key: id, kind: "exam", at: when, title, sub: "TOEIC", text: [text], open: id, many: { of: "toeic", open: "past" } });

test("날짜순: 새것부터, 같은 날의 단어와 문제는 한 카드, 때를 모르는 것은 뺀다", () => {
  const days = daysOf([
    word("木", at(30, 9), "나무"),
    word("imbatível", at(30, 11), "무적의"),
    solved("p5-1", "단문 빈칸", at(29, 8), "a"),
    solved("p5-2", "단문 빈칸", at(29, 9), "b"),
    solved("p3-1", "짧은 대화", at(29, 7), "c"),
    { key: "v", kind: "clip", at: at(30, 10), title: "Nice to meet you", open: "clip" },
    { key: "old", kind: "clip", at: 0, title: "Old", open: "old" },
    word("น้ำ", at(28), "물"),
  ]);
  assert.deepEqual(days.map((day) => day.list.map((one) => [one.title, one.sub, one.open])), [
    [["imbatível", "木", "words"], ["Nice to meet you", undefined, "clip"]],
    [["단문 빈칸 · 짧은 대화", "TOEIC", "past"]],
    [["น้ำ", "물", "น้ำ"]],
  ]);
});

test("찾기: 대소문자와 자모 꼴을 가리지 않고, 안의 글에서 찾으면 그 줄을 보인다", () => {
  const all = [word("imbatível", at(30), "무적의"), word("水", at(29), "물"), solved("p5-1", "단문 빈칸", at(28), "Is it a Supermarket?")];
  assert.deepEqual(findRecords(all, "IMBATÍVEL".normalize("NFD")).map((one) => one.key), ["w:imbatível"]);
  assert.deepEqual(findRecords(all, "水").map((one) => one.key), ["w:水"]);
  assert.deepEqual(findRecords(all, "물").map((one) => one.key), ["w:水"]);
  assert.deepEqual(findRecords(all, "supermarket").map((one) => one.sub), ["Is it a Supermarket?"]);
  assert.deepEqual(findRecords(all, " "), []);
});
