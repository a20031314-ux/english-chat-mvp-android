import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import type { ReadLine } from "../reading/reading.ts";
import { kvDelete, kvGetJson, kvSetJson } from "./kv.ts";
import { cardOf, growWords, wantedIn } from "./wordGrow.ts";
import { droppedWords, dropGrown, grownCards } from "./wordGrowStore.ts";

process.env.ANTHROPIC_API_KEY = "test";
process.env.OPENAI_API_KEY = "test";
process.env.MODEL_FALLBACK = "off";

const line = (t: string, rest: Partial<ReadLine> = {}): ReadLine => ({ t, k: "해석이다.", ...rest });
const card = (n: number, word: string, over: object = {}) => ({ n, word, pos: "noun", topic: "nature", ko: "뜻", examples: [[`I saw a ${word} today.`, "오늘 봤어요."], [`The ${word} is very old.`, "아주 오래됐어요."]], forms: [], ...over });

/** 쓰는 모델의 답(묻는 글을 보고)과 검사가 걸 번호. */
let write: (user: string) => object[] = () => [];
let bad: number[] = [];
let asked: string[] = [];
globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
  const body = JSON.parse(String(init!.body)) as { messages: { content: { text: string }[] }[]; system: string };
  const user = body.messages[0]!.content[0]!.text;
  const judging = body.system.includes("You check new entries");
  asked.push(judging ? "judge" : user);
  const input = judging ? { bad: bad.map((n) => ({ n, why: "wrong" })) } : { cards: write(user) };
  return new Response(JSON.stringify({ content: [{ type: "tool_use", name: "respond", input }], stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 } }));
}) as typeof fetch;
const meter = () => undefined;
const today = `wordsgrow:v1:texts:${new Date().toISOString().slice(0, 10)}`;

beforeEach(async () => {
  asked = [];
  bad = [];
  await kvDelete(["wordsgrow:v1:count", "wordsgrow:v1:list:0", "wordsgrow:v1:list:1", "wordsgrow:v1:skip", "wordsgrow:v1:gone", today]);
});

test("찾기 — 이름 자리에만 나온 말은 빼고, 뜻을 적어 둔 것 먼저, 표현은 주석에서", () => {
  const known = (form: string) => ["the", "saw", "a", "in", "and", "is"].includes(form.toLowerCase());
  const wants = wantedIn([line("The blorp saw Zanzi."), line("Zanzi is in a quimby.", { w: [["quimby", "큄비"]], n: [["is in a", "안에 있다", "써요."]] })], known, () => false);
  assert.deepEqual(wants.map((one) => one.form), ["quimby", "blorp", "is in a"]);
  assert.deepEqual(wantedIn([line("The saw and Zanzi.")], known, () => false), []);
});

test("카드 검사 — 그 글의 말이 아니거나 예문에 그 말이 없으면 버림", () => {
  const want = { form: "blorps", t: "The blorps ran." };
  assert.equal(cardOf(card(0, "blorp"), want)?.w, "blorp");
  assert.equal(cardOf(card(0, "zzz"), want), null);
  assert.equal(cardOf(card(0, "blorp", { examples: [["No such word here.", "없어요."], ["The blorp is old.", "오래됐어요."]] }), want), null);
  assert.equal(cardOf(card(0, "blorp", { ko: "a thing" }), want), null);
  // 불규칙 꼴은 카드에 적힌 것으로.
  assert.deepEqual(cardOf(card(0, "blim", { pos: "verb", forms: ["blam"], examples: [["They blim every day.", "매일 해요."], ["We blam it last night.", "어젯밤에 했어요."]] }), { form: "blam", t: "He blam it." })?.f, ["blam"]);
  // 표현은 동사 꼴이 바뀌어도(사전의 불규칙 꼴).
  const phrase = cardOf(card(0, "take blorp in", { examples: [["She took blorp in the race.", "참가했어요."], ["I want to take blorp in it.", "참가하고 싶어요."]] }), { form: "took blorp in", t: "He took blorp in the race.", phrase: true }, { took: "take" });
  assert.deepEqual([phrase?.w, phrase?.pos], ["take blorp in", "phrase"]);
});

test("더하기 — 이미 있는 말은 빼고, 검사에 걸린 카드는 안 넣고, 이름은 다시 묻지 않음", async () => {
  write = (user) => [...user.matchAll(/^(\d+)\. (\S+)/gm)].map(([, n, form]) => (form === "Zorblat" ? { n: Number(n), skip: true } : card(Number(n), form!.toLowerCase())));
  const text = [line("The blorp saw a quimby near the houses."), line("Zorblat likes the snarfle.")];
  bad = [1];
  const first = await growWords(text, meter);
  assert.equal(first!.length, 2);
  assert.equal(asked[0]!.includes("houses"), true);
  assert.equal(/^\d+\. houses/m.test(asked[0]!), false);
  assert.deepEqual(await kvGetJson("wordsgrow:v1:skip"), ["zorblat"]);
  // 걸린 말만 다음 글에서 다시 묻는다.
  bad = [];
  asked = [];
  assert.equal((await growWords(text, meter))!.length, 1);
  assert.equal([...asked[0]!.matchAll(/^\d+\./gm)].length, 1);
  assert.deepEqual(await growWords(text, meter), []);
  assert.equal((await grownCards()).total, 3);
  assert.equal((await grownCards(2)).cards.length, 1);
});

test("묶음이 넘어가도 차례대로, 지운 말은 다시 더하지 않음", async () => {
  const old = Array.from({ length: 49 }, (_, n) => ({ w: `old${"a".repeat(n)}`, pos: "noun", ko: "뜻", lines: [] }));
  await kvSetJson("wordsgrow:v1:list:0", old);
  await kvSetJson("wordsgrow:v1:count", 49);
  write = (user) => [...user.matchAll(/^(\d+)\. (\S+)/gm)].map(([, n, form]) => card(Number(n), form!));
  const text = [line("The blorp saw a quimby and a snarfle.")];
  assert.deepEqual(await growWords(text, meter), ["blorp", "quimby", "snarfle"]);
  const all = await grownCards();
  assert.deepEqual([all.total, all.cards.length, all.cards.at(-1)!.w], [52, 52, "snarfle"]);
  assert.deepEqual((await grownCards(50)).cards.map((one) => one.w), ["quimby", "snarfle"]);
  await dropGrown("blorp");
  assert.deepEqual(await droppedWords(), ["blorp"]);
  assert.deepEqual(await growWords(text, meter), []);
});

test("모델이 실패하거나 하루 몫을 넘으면 null, 저장소를 못 읽은 것 같으면 덮지 않음", async () => {
  const text = [line("The blorp is here.")];
  write = () => {
    throw new Error("down");
  };
  assert.equal(await growWords(text, meter), null);
  write = () => [card(0, "blorp")];
  await kvSetJson("wordsgrow:v1:list:0", [{ w: "old", pos: "noun", ko: "뜻", lines: [] }]);
  assert.equal(await growWords(text, meter), null);
  assert.equal((await kvGetJson<object[]>("wordsgrow:v1:list:0"))!.length, 1);
  await kvSetJson(today, 99);
  assert.equal(await growWords(text, meter), null);
});
