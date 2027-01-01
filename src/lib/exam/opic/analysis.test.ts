import assert from "node:assert/strict";
import test from "node:test";
import { answerPrompt, gradeRange, isAnswered, keepFix, measure, notesNow, parseAgain, parseAnswer, parseReport, quotedFrom, reportPrompt } from "./analysis.ts";
import { EN_LADDER } from "../../curriculum/stages/en.ts";
import { ENGLISH_CONSTRUCTIONS } from "../../learner/constructions.ts";
import { fixTag } from "./tags.ts";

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

const line = (en: string, step: unknown = 5) => ({ en, step, meaning: "뜻" });

test("답 하나 읽기 — 까닭은 정해진 이름만, 없는 이름과 없는 자리는 뺀다", () => {
  const notes = parseAnswer(
    `Here: ${JSON.stringify({
      fixes: [{ said: "we eat lunch there", right: "we ate lunch there", tag: "past-simple" }, { said: "I go to", right: "I went to", tag: "지난 일이라 went예요" }, { said: "nope", right: "x", tag: "order" }],
      better: [{ said: "It was very fun, and we eat lunch there.", right: "It was fun because we ate lunch there.", tag: "conjunctions" }],
      missing: ["누구와 갔는지"],
      script: [line("Last week I went to the park near {where it is}."), line("It was fun.", 99), line("")],
      ideas: ["날씨", "친구"],
      starters: ["Last week, I ..."],
    })}`,
    heard,
  );
  assert.deepEqual(notes?.fixes.map(({ tag, better }) => [tag, better]), [["past-simple", undefined], [undefined, undefined], ["conjunctions", true]]);
  assert.deepEqual(notes?.script.map(({ step }) => step), [5, undefined]);
  assert.deepEqual(notes?.missing, ["누구와 갔는지"]);
  assert.equal(parseAnswer("not json", heard), null);
  assert.equal(parseAnswer(`{"fixes":[],"script":[]}`, heard), null);
});

test("예전에 저장된 분석은 문장으로 나눠 읽는다", () => {
  const old = { fixes: [{ said: "a", right: "b", why: "c" }], polished: "I went there. It was fun!", ideas: [], starters: [] };
  const notes = notesNow(old, ["언제"]);
  assert.deepEqual(notes.script.map(({ en }) => en), ["I went there.", "It was fun!"]);
  assert.deepEqual(notes.missing, ["언제"]);
  assert.deepEqual(notes.fixes, [{ said: "a", right: "b" }]);
  assert.equal(notesNow(notes), notes);
});

test("문법 항목은 모두 사전의 문법 한 장으로 이어진다", () => {
  for (const { id } of ENGLISH_CONSTRUCTIONS) {
    const [stage, at] = fixTag(id)!.key!.slice(2).split(":").map(Number);
    assert.equal(EN_LADDER.stages.find((one) => one.order === stage)?.grammar[at!]?.constructionId, id);
  }
  assert.equal(fixTag("order")?.key, null);
  assert.equal(fixTag("nothing"), null);
});

test("등급 범위는 셋까지, 뒤집히면 바로잡고, 답 없는 문항은 none", () => {
  const body = { low: "AL", high: "IL", answers: [{ n: 1, reached: "full" }, { n: 2, reached: "full" }] };
  const report = parseReport(JSON.stringify(body), [true, false]);
  assert.equal(gradeRange(report!), "IM1 – IM3");
  assert.deepEqual(report!.answers, [{ reached: "full" }, { reached: "none" }]);
  assert.equal(gradeRange(parseReport(JSON.stringify({ ...body, low: "IM2", high: "IH" }), [true], true)!), "IM2");
  assert.equal(parseReport(`{"low":"B2","high":"C1"}`, [true]), null);
});

test("멈춤·길이·확신 없는 낱말 재기", () => {
  const word = (text: string, start: number, end: number, confidence: number | null = 0.9) => ({ text, start, end, confidence });
  const result = measure([word("I", 1, 1.2), word("went,", 1.3, 1.6, 0.3), word("—", 1.6, 1.7), word("home", 4, 4.5)]);
  assert.deepEqual(result, { seconds: 4, words: 3, pauses: 1, unsure: ["went"] });
  assert.ok(isAnswered(result));
  assert.ok(!isAnswered({ words: 2 }));
  assert.deepEqual(measure([]), { seconds: 0, words: 0, pauses: 0, unsure: [] });
});

test("뜻은 앱 언어로 쓰라고 하고 발음은 보지 않는다", () => {
  assert.match(answerPrompt("Japanese"), /what the sentence means in Japanese/);
  for (const prompt of [answerPrompt("Japanese"), reportPrompt(15)]) assert.match(prompt, /Never judge or mention pronunciation/);
  assert.deepEqual(parseAgain(`{"better":["a"],"still":[]}`), { better: ["a"], still: [] });
});
