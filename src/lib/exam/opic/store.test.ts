import assert from "node:assert/strict";
import test from "node:test";
import { KEEP_ATTEMPTS, KEEP_AUDIO, trimmed, type Attempt } from "./store.ts";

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

test("녹음은 최근 셋만, 진단은 스무 번까지", () => {
  const list = Array.from({ length: KEEP_ATTEMPTS + 2 }, (_, n) => attempt(n));
  const { put, remove } = trimmed(list);
  assert.equal(put.length, KEEP_ATTEMPTS - KEEP_AUDIO);
  assert.equal(put[0]!.id, `a${KEEP_AUDIO}`);
  assert.ok(put.every((one) => one.answers[0]!.recording === null && one.answers[0]!.heard));
  assert.deepEqual(remove, [`a${KEEP_ATTEMPTS}`, `a${KEEP_ATTEMPTS + 1}`]);
});

test("아직 받아쓰지 못한 녹음은 오래돼도 남긴다", () => {
  const list = Array.from({ length: 5 }, (_, n) => attempt(n, n !== 4));
  assert.deepEqual(trimmed(list).put.map((one) => one.id), ["a3"]);
});
