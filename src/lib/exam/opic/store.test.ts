import assert from "node:assert/strict";
import test from "node:test";
import { KEEP, trimmed, type Attempt } from "./store.ts";

const attempt = (n: number, heard = true): Attempt => ({
  id: `a${n}`,
  at: 1000 - n,
  level: 4,
  report: null,
  answers: [{
    question: { id: "home:D1", kind: "describe", text: "?" },
    recording: { bytes: new ArrayBuffer(4), mimeType: "audio/webm", seconds: 3 },
    heard: heard ? { text: "x", seconds: 1, words: 1, pauses: 0, unsure: [] } : null,
    notes: null,
  }],
});

test("모의고사와 연습은 따로 세어 남긴다", () => {
  const mocks = Array.from({ length: KEEP.mock.all + 1 }, (_, n) => ({ ...attempt(1000 + n), mock: { survey: [], relevel: 0 as const } }));
  const drills = Array.from({ length: KEEP.drill.all + 2 }, (_, n) => attempt(n));
  const { put, remove } = trimmed([...drills, ...mocks]);
  assert.equal(put.length, KEEP.mock.all - KEEP.mock.audio + KEEP.drill.all - KEEP.drill.audio);
  assert.ok(put.every((one) => one.answers[0]!.recording === null && one.answers[0]!.heard));
  assert.deepEqual(remove, [`a${1000 + KEEP.mock.all}`, `a${KEEP.drill.all}`, `a${KEEP.drill.all + 1}`]);
});

test("아직 받아쓰지 못한 녹음은 오래돼도 남긴다", () => {
  const list = Array.from({ length: 7 }, (_, n) => attempt(n, n !== 6));
  assert.deepEqual(trimmed(list).put.map((one) => one.id), ["a5"]);
});
