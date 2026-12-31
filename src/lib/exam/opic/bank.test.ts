import assert from "node:assert/strict";
import test from "node:test";
import { ROLEPLAYS, TOPICS } from "./bank.ts";

/** 뜻을 지는 낱말만 — 묻는 말의 틀(when·do you·usually …)과 복수·시제 꼬리는 뗀다. */
const FRAME = new Set("a an the of to in on at is are was were do does did you your i me my it and or for with what how tell about that there when who where which why have has they their them these usually last time go one any".split(" "));
const words = (text: string) => new Set(text.toLowerCase().replace(/[^a-z' ]/g, " ").split(/\s+/).filter((word) => word && !FRAME.has(word)).map((word) => word.replace(/(ing|ed|es|s)$/, "")));

test("글자까지 같은 질문은 없다", () => {
  for (const level of ["full", "easy"] as const) {
    const lines = [...TOPICS.flatMap((topic) => Object.values(topic[level])), ...ROLEPLAYS.flatMap((play) => play.problems.map((problem) => problem[level]))];
    assert.equal(new Set(lines).size, lines.length);
  }
});

test("주제가 다른데 말만 바꾼 같은 질문은 없다", () => {
  const same: string[] = [];
  for (const level of ["full", "easy"] as const) {
    const all = TOPICS.flatMap((topic) => Object.entries(topic[level]).map(([angle, text]) => ({ topic: topic.id, angle, words: words(text as string) })));
    for (const [at, a] of all.entries()) {
      for (const b of all.slice(at + 1)) {
        if (a.topic === b.topic || a.angle !== b.angle) continue;
        const shared = [...a.words].filter((word) => b.words.has(word)).length;
        if (shared && shared / new Set([...a.words, ...b.words]).size >= 0.75) same.push(`${level} ${a.topic}·${b.topic}:${a.angle}`);
      }
    }
  }
  assert.deepEqual(same, []);
});
