import assert from "node:assert/strict";
import test from "node:test";
import { RESCUES } from "./rescue.ts";
import { STUCK_STEPS, fill, pieces } from "./study.ts";

const slots = (text: string) => pieces(text).flatMap((piece) => ("slot" in piece ? [piece.options.length] : []));

test("처음 보는 질문 — 열둘이 저마다 다르고, 문장의 자리는 영어와 한국어가 짝이 맞는다", () => {
  assert.equal(new Set(RESCUES.map((one) => one.id)).size, 12);
  for (const { id, when, how, say } of RESCUES) {
    for (const text of [when, how]) assert.ok(text.ko && text.en, id);
    assert.ok(slots(say.en).length && slots(say.en).every((count) => count >= 2), id);
    assert.deepEqual(slots(say.ko), slots(say.en), id);
  }
});

test("예로 든 답은 그 문장을 실제로 쓰고, 줄마다 해석이 있다", () => {
  for (const { id, say, ask, answer } of RESCUES) {
    assert.ok(ask && answer.length >= 3, id);
    for (const line of answer) assert.ok(line.en && /[가-힣]/.test(line.ko), id);
    // 바꿔 끼우는 자리 앞의 말이 답에 그대로 나온다.
    const opening = fill(say.en.split("{")[0]!, []).trim().toLowerCase();
    assert.ok(answer.map((line) => line.en).join(" ").toLowerCase().includes(opening), `${id}: ${opening}`);
  }
  assert.deepEqual(RESCUES.flatMap((one) => one.step ?? []), [...STUCK_STEPS]);
});
