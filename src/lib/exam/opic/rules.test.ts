import assert from "node:assert/strict";
import test from "node:test";
import { assumed, CASES } from "../../../../scripts/opic-score/cases.ts";
import { countWords, GRADES, type Heard } from "./analysis.ts";
import { askedParts } from "./asked.ts";
import { ROLEPLAYS, TOPICS } from "./bank.ts";
import type { Question } from "./question.ts";
import { examine, gradeOf, stepOf, type Verdict } from "./rules.ts";
import { parseVerdict } from "./verdict.ts";

const heard = (text: string): Heard => ({ text, words: countWords(text), seconds: 60, pauses: 0, unsure: [] });
const ask = (kind: Question["kind"], text: string): Question => ({ id: "x", kind, text });

test("물은 것을 질문에서 나눈다", () => {
  assert.deepEqual(askedParts("Let's talk about movies. Tell me about the last movie you watched. What was it about, who were you with, and what did you think of it?"), [
    "Tell me about the last movie you watched", "What was it about", "who were you with", "what did you think of it",
  ]);
  assert.deepEqual(askedParts("I'm sorry, but there is a problem. The jacket has a hole. Call the store, explain the situation, and suggest two or three ways to solve it."), [
    "explain the situation", "suggest two or three ways to solve it",
  ]);
  for (const topic of TOPICS) for (const text of [...Object.values(topic.full), ...Object.values(topic.easy)]) {
    const parts = askedParts(text);
    assert.ok(parts.length >= 1 && parts.length <= 4 && parts.every((part) => part.length > 2), text);
  }
  for (const play of ROLEPLAYS) assert.ok(askedParts(play.experience).length >= 2);
});

test("되풀이한 말·질문을 읽은 말·다른 답에서 한 말은 세지 않는다", () => {
  const question = ask("describe", "What does your home look like when you walk in?");
  const line = "My home is small but it has a big window in the kitchen.";
  const once = examine(question, heard(line));
  assert.equal(once.own, 13);
  assert.equal(examine(question, heard(`${line} ${line}`)).own, 13);
  assert.equal(examine(question, heard(`What does your home look like when you walk in? ${line}`)).own, 13);
  const again = examine(question, heard(line), [`Hello. ${line}`]);
  assert.equal(again.own, 0);
  assert.equal(again.shared.length, 1);
});

test("지난 이야기에서 현재로 돌아간 토막만 후보로", () => {
  const story = ask("past", "Tell me about your last trip.");
  const facts = examine(story, heard("I went to Busan last summer. We go to the beach and we ate noodles. My sister give me her hat. Now I always check the weather. I think it was a good trip."));
  assert.deepEqual(facts.slips, ["We go to the beach", "My sister give me her hat"]);
  assert.deepEqual(examine(ask("routine", "What do you do?"), heard("I get up at seven. I go to work by bus.")).slips, []);
});

test("AI의 '예'가 없으면 문단 계단을 주지 않는다", () => {
  const { question, facts, verdict } = assumed(CASES.find((one) => one.name === "AL로 쓴 답")!)[0]!;
  const yes = verdict as Verdict;
  assert.equal(stepOf(question, facts, yes, true), 3);
  assert.equal(stepOf(question, facts, null, true), 1);
  assert.equal(stepOf(question, facts, { ...yes, paragraph: false }, false), 1);
  assert.equal(stepOf(question, facts, { ...yes, parts: [true, false, true] }, false), 2);
  assert.equal(stepOf(question, facts, { ...yes, onTopic: false }, false), 0);
});

test("수준별 답과 망가뜨린 답이 기대한 등급에 걸친다(예/아니오는 가정)", () => {
  for (const one of CASES) {
    const { low, high } = gradeOf(assumed(one));
    const range = GRADES.slice(GRADES.indexOf(low), GRADES.indexOf(high) + 1);
    assert.ok(range.some((grade) => one.expect.includes(grade)), `${one.name}: ${low}–${high}`);
    assert.ok(range.length <= 3);
  }
});

test("쉬운 질문은 IM2까지, 다시 볼 문항은 셋까지", () => {
  const list = assumed(CASES.find((one) => one.name === "IH로 쓴 답")!);
  assert.equal(gradeOf(list, true).high, "IM2");
  const outcome = gradeOf(list);
  assert.ok(outcome.doubts.includes("border"));
  assert.equal(outcome.again.length, 3);
});

test("개수가 어긋난 예/아니오는 쓰지 않는다", () => {
  const raw = (checks: unknown) => JSON.stringify({ fixes: [], polished: "x", checks });
  const good = { parts: [true, false], on_topic: true, paragraph: false, slips: [true] };
  assert.deepEqual(parseVerdict(raw(good), 2, 1), { parts: [true, false], onTopic: true, paragraph: false, slips: [true] });
  assert.equal(parseVerdict(raw(good), 3, 1), null);
  assert.equal(parseVerdict(raw({ ...good, slips: [] }), 2, 1), null);
  assert.equal(parseVerdict(raw({ ...good, paragraph: "yes" }), 2, 1), null);
  assert.equal(parseVerdict(JSON.stringify({ fixes: [] }), 2, 0), null);
});
