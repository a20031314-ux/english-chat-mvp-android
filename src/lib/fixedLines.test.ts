import assert from "node:assert/strict";
import { test } from "node:test";
import { fixedLinesKey, KEPT_LINES, readFixedLines, withFixedLine, writeFixedLines, type FixedLine } from "./fixedLines.ts";

const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
};
const line = (id: string, text: string): FixedLine => ({ id, text, kind: "fixed", better: `${text}.` });

test("새 줄이 맨 위, 같은 문장은 한 번, 정한 수까지만", () => {
  let lines: FixedLine[] = [];
  for (let i = 0; i < KEPT_LINES + 2; i++) lines = withFixedLine(lines, line(`${i}`, `문장 ${i}`));
  assert.equal(lines.length, KEPT_LINES);
  assert.equal(lines[0].text, `문장 ${KEPT_LINES + 1}`);
  lines = withFixedLine(lines, line("again", lines[2].text));
  assert.equal(lines.length, KEPT_LINES);
  assert.equal(lines[0].id, "again");
});

test("학습 언어마다 따로 — 일본어·스페인어", () => {
  writeFixedLines("ja", [line("a", "昨日海に行きます")]);
  writeFixedLines("es", [line("b", "Ayer voy a la playa")]);
  assert.equal(readFixedLines("ja")[0].text, "昨日海に行きます");
  assert.equal(readFixedLines("es")[0].text, "Ayer voy a la playa");
  assert.deepEqual(readFixedLines("th"), []);
});

test("깨진 저장값은 버린다", () => {
  store.set(fixedLinesKey("fr"), '[{"id":1},{"id":"x","text":"Je suis","kind":"clean","better":"Je suis"}]');
  assert.equal(readFixedLines("fr").length, 1);
  store.set(fixedLinesKey("fr"), "{");
  assert.deepEqual(readFixedLines("fr"), []);
});
