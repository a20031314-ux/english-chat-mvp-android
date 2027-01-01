import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import probe from "../reading/newsProbe.json" with { type: "json" };
import { WORKS } from "../reading/reading.ts";
import { kvDelete, kvGetJson, kvSetJson } from "./kv.ts";
import { growNews, makeNews } from "./newsMake.ts";
import { newsPiece, newsTrial, publicNews, removeNews, switchNews } from "./newsStore.ts";

process.env.ANTHROPIC_API_KEY = "test";
process.env.OPENAI_API_KEY = "test";
process.env.MODEL_FALLBACK = "off";

const sentence = (n: number) => `Number ${n} is a long enough sentence about the small mountain village and its people.`;
const body = `<p>${Array.from({ length: 20 }, (_, n) => sentence(n)).join(" ")}</p>`.concat(`<p>${Array.from({ length: 20 }, (_, n) => sentence(n + 20)).join(" ")}</p>`);
const post = (id: number, over: object = {}) => ({ id, date: "2026-12-30T00:00:00", modified_gmt: "2026-12-30T00:00:00", link: `https://globalvoices.org/${id}/`, title: { rendered: `Village ${id}` }, content: { rendered: body }, _embedded: { "wp:term": [[{ taxonomy: "category", name: "Nepal" }, { taxonomy: "category", name: "Food" }]] }, ...over });

/** 검사가 걸 문장(차례마다 하나씩 줄어듦)과 부른 모델 일. */
let fresh: object[] = [];
let bad: number[][] = [];
let calls: string[] = [];
const reply = (input: object) => new Response(JSON.stringify({ content: [{ type: "tool_use", name: "respond", input }], stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 } }));
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.includes("/wp-json/")) return new Response(JSON.stringify(url.includes("after=") ? fresh : []));
  if (url.startsWith("https://globalvoices.org/")) return new Response(`<div class='contributor-name'><span class='credit-label'>Written by</span><a class='user-link'>Ana B</a></div>`);
  const text = (JSON.parse(String(init!.body)) as { messages: { content: { text: string }[] }[]; system: string });
  const user = text.messages[0]!.content[0]!.text;
  if (text.system.includes("You choose news")) return reply({ ok: true, topic: "food?", level: 2, words: "basic", grammar: ["past", "zzz"] });
  const rows = [...user.matchAll(/^(\d+)\. (.+)$/gm)];
  if (text.system.includes("You check Korean")) {
    calls.push("judge");
    const own = rows[0]![2] === probe[0]!.t ? [] : (bad.at(0) ?? []).filter((n) => rows.some(([, one]) => Number(one) === n));
    return reply({ bad: own.map((n) => ({ n, why: "wrong" })) });
  }
  calls.push(user.includes("problem with") ? "fix" : "write");
  if (user.includes("problem with")) bad.shift();
  return reply({ lines: rows.map(([, n]) => ({ n: Number(n), ko: `${n}번은 작은 산골 마을과 사람들을 다룬 넉넉히 긴 문장이다.`, words: [["village", "마을"]], notes: [] })) });
}) as typeof fetch;
const meter = (op: string) => void op;

beforeEach(async () => {
  calls = [];
  bad = [];
  await kvDelete(["news:v1:list", "news:v1:gone", "news:v1:off", "news:v1:lock", "news:v1:tries:trial"]);
  await kvSetJson("news:v1:probe", 1);
});

test("한 편 만들기 — 정치 분류·이미 있는 기사는 건너뛰고, 시험 동안 앱에는 안 보임", async () => {
  fresh = [post(1, { _embedded: { "wp:term": [[{ taxonomy: "category", name: "War &#038; Conflict" }]] } }), post(Number(WORKS.find((one) => one.kind === "news")!.id.slice(2))), post(3)];
  assert.deepEqual(await makeNews(meter), { made: "gv3" });
  const trial = (await newsTrial())!;
  const work = trial.works[0]!;
  assert.deepEqual([work.author, work.topic, work.grammar, work.parts.length], ["Ana B", "society", ["past"], 2]);
  assert.equal(trial.pieces.flatMap((one) => one!.ps.flat()).length, 40);
  assert.deepEqual(trial.pieces[0]!.ps[0]![0]!.w, [["village", "마을"]]);
  assert.deepEqual(await publicNews(), []);
  assert.equal(await newsPiece("gv3-1"), null);
  // 같은 기사는 다시 만들지 않는다.
  assert.deepEqual(await makeNews(meter), { stopped: "no candidates" });
});

test("걸린 문장은 한 번만 다시 쓰고, 또 걸리면 기사를 버림", async () => {
  fresh = [post(4)];
  bad = [[2]];
  assert.deepEqual(await makeNews(meter), { made: "gv4" });
  assert.equal(calls.filter((one) => one === "fix").length, 1);
  fresh = [post(5)];
  bad = [[2], [2]];
  assert.match((await makeNews(meter)).failed!, /still wrong/);
  assert.deepEqual((await newsTrial())!.gone.map((one) => one.gv), [5]);
  assert.deepEqual(await makeNews(meter), { stopped: "no candidates" });
});

test("해 볼 몫을 다 쓴 뒤에는 모델을 부르지 않음, 검사 재기는 따로 한 번", async () => {
  fresh = [post(8)];
  await kvSetJson("news:v1:tries:trial", 16);
  assert.deepEqual(await makeNews(meter), { stopped: "enough tries" });
  await kvDelete(["news:v1:probe"]);
  assert.deepEqual(await makeNews(meter), { stopped: "probe" });
  assert.deepEqual(calls, ["judge"]);
});

test("멈추기와 내리기 — 내린 기사는 다시 올라오지 않음", async () => {
  fresh = [post(6)];
  await switchNews(true);
  assert.deepEqual(await makeNews(meter), { stopped: "off" });
  await switchNews(false);
  await makeNews(meter);
  assert.equal(await removeNews("gv6", "test"), true);
  assert.equal(await removeNews("gv6", "test"), false);
  assert.equal(await kvGetJson("news:v1:piece:gv6-1"), null);
  assert.deepEqual(await makeNews(meter), { stopped: "no candidates" });
});

test("올린 기사의 낱말은 한 번만 본다", async () => {
  fresh = [post(7)];
  await makeNews(meter);
  calls = [];
  // 기사 낱말이 모두 사전에 있어 모델을 부르지 않는다.
  // 시험 동안(안 보이는 기사)에는 사전에 넣지 않는다.
  assert.equal(await growNews(meter), null);
  assert.deepEqual(await growNews(meter, true), { from: "gv7", grown: [] });
  assert.equal(await growNews(meter, true), null);
  assert.deepEqual(calls, []);
});
