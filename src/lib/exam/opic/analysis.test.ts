import assert from "node:assert/strict";
import test from "node:test";
import { answerPrompt, gradeRange, isAnswered, keepFix, measure, parseAgain, parseAnswer, parseReport, quotedFrom, reportPrompt } from "./analysis.ts";

const heard = { text: "Last week I go to the park with my friend. It was very fun, and we eat lunch there.", unsure: ["lunch"] };

test("하지 않은 말·바뀐 게 없는 것·확신 없는 낱말을 바꾼 교정은 버린다", () => {
  assert.ok(keepFix({ said: "Last week I go to the park", right: "Last week I went to the park", why: "" }, heard));
  assert.ok(!keepFix({ said: "Yesterday I go to school", right: "Yesterday I went to school", why: "" }, heard));
  assert.ok(!keepFix({ said: "it was very fun", right: "It was very fun.", why: "" }, heard));
  assert.ok(!keepFix({ said: "we eat lunch there", right: "we ate launch there", why: "" }, heard));
  assert.ok(keepFix({ said: "we eat lunch there", right: "we ate lunch there", why: "" }, heard));
});

test("인용은 낱말 순서로 본다", () => {
  assert.ok(quotedFrom("my friend. It was", heard.text));
  assert.ok(!quotedFrom("friend my", heard.text));
  assert.ok(!quotedFrom("...", heard.text));
});

test("답 하나 읽기", () => {
  const notes = parseAnswer(
    `Here: {"fixes":[{"said":"we eat lunch there","right":"we ate lunch there","why":"지난 일이라 ate예요"},{"said":"nope","right":"x","why":""}],"polished":"Last week I went to the park.","ideas":["날씨","친구"],"starters":["Last week, I ..."]}`,
    heard,
  );
  assert.equal(notes?.fixes.length, 1);
  assert.equal(notes?.ideas.length, 2);
  assert.equal(parseAnswer("not json", heard), null);
  assert.equal(parseAnswer(`{"fixes":[]}`, heard), null);
});

test("등급 범위는 셋까지, 뒤집히면 바로잡고, 답 없는 문항은 none", () => {
  const body = { low: "AL", high: "IL", why: "근거", next: ["a", "b", "c"], answers: [{ n: 1, reached: "full", missing: ["남은 것"] }, { n: 2, reached: "full" }] };
  const report = parseReport(JSON.stringify(body), [true, false]);
  assert.equal(gradeRange(report!), "IM1 – IM3");
  assert.equal(report!.next.length, 2);
  assert.deepEqual(report!.answers[0]!.missing, []);
  assert.equal(report!.answers[1]!.reached, "none");
  assert.equal(gradeRange(parseReport(JSON.stringify({ ...body, low: "IM2", high: "IH" }), [true], true)!), "IM2");
  assert.equal(parseReport(`{"low":"B2","high":"C1","why":"x"}`, [true]), null);
});

test("멈춤·길이·확신 없는 낱말 재기", () => {
  const word = (text: string, start: number, end: number, confidence: number | null = 0.9) => ({ text, start, end, confidence });
  const result = measure([word("I", 1, 1.2), word("went,", 1.3, 1.6, 0.3), word("—", 1.6, 1.7), word("home", 4, 4.5)]);
  assert.deepEqual(result, { seconds: 4, words: 3, pauses: 1, unsure: ["went"] });
  assert.ok(isAnswered(result));
  assert.ok(!isAnswered({ words: 2 }));
  assert.deepEqual(measure([]), { seconds: 0, words: 0, pauses: 0, unsure: [] });
});

test("설명은 앱 언어로 쓰라고 하고 발음은 보지 않는다", () => {
  for (const prompt of [answerPrompt("Japanese"), reportPrompt("Japanese", 15)]) {
    assert.match(prompt, /Write every explanation in Japanese/);
    assert.match(prompt, /Never judge or mention pronunciation/);
  }
  assert.deepEqual(parseAgain(`{"better":["a"],"still":[]}`), { better: ["a"], still: [] });
});
