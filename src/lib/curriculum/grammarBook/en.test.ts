import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { GOALS } from "../../exam/points.ts";
import { ladderFor } from "../stages/index.ts";
import { GRAMMAR_GROUPS, grammarBook, grammarCard, grammarOfPoint, searchGrammar, type GrammarPage } from "./en.ts";

const book = grammarBook("en");
const pages = JSON.parse(readFileSync(new URL("./en.ko.json", import.meta.url), "utf8")) as Record<string, GrammarPage>;
const plain = (text: string) => text.toLowerCase().replace(/[\p{P}\s]+/gu, "");

test("문법 카드 — 단계 문법이 모두 있고, 열쇠와 이름이 겹치지 않고, 종류마다 한 장은 있음", () => {
  const keys = book.map((one) => one.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const name of [(one: (typeof book)[number]) => one.name.ko, (one: (typeof book)[number]) => one.name.en]) assert.equal(new Set(book.map(name)).size, book.length);
  for (const stage of ladderFor("en")!.stages) stage.grammar.forEach((_, at) => assert.ok(keys.includes(`g|${stage.order}:${at}`), `${stage.order}:${at}`));
  for (const group of GRAMMAR_GROUPS) assert.ok(book.some((one) => one.group === group), group);
  assert.deepEqual(grammarBook("ja"), []);
  assert.equal(grammarCard("es", "g|noun-slot"), null);
});

test("문법 설명 — 카드마다 한 장, 칸이 비지 않고 틀린 꼴과 바른 꼴이 다르고 한국어가 들어 있음", () => {
  assert.deepEqual(Object.keys(pages).sort(), book.map((one) => one.key).sort());
  const bad: string[] = [];
  const korean = (text: string) => /\p{Script=Hangul}/u.test(text);
  for (const [key, page] of Object.entries(pages)) {
    const need = (ok: unknown, what: string) => ok || bad.push(`${key}: ${what}`);
    for (const text of [page.rule, page.exceptions, page.usage]) need(korean(text) && /[요죠]\.$/.test(text), text);
    need(page.forms.length >= 2 && page.forms.length <= 6, "꼴 표");
    for (const row of page.forms) need(row.from && row.to && row.from !== row.to && row.note, `${row.from} → ${row.to}`);
    need(page.mistakes.length >= 2, "흔한 실수");
    for (const one of page.mistakes) need(one.wrong !== one.right && korean(one.why), one.wrong);
    need(page.examples.length === 2 && page.examples.every((one) => korean(one.ko) && !korean(one.text)), "예문");
    const wrong = new Set(page.mistakes.map((one) => plain(one.wrong)));
    for (const one of page.examples) need(!wrong.has(plain(one.text)), one.text);
  }
  assert.deepEqual(bad, []);
});

test("시험 문법 항목마다 여는 카드가 있음", () => {
  for (const goal of Object.values(GOALS)) for (const group of goal.groups) for (const point of group.points) {
    const key = grammarOfPoint(point.id);
    if (group.id === "grammar") assert.ok(key && grammarCard("en", key), point.id);
    else if (key) assert.ok(grammarCard("en", key), point.id);
  }
});

test("찾기 — 학교에서 부르는 이름과 영어 낱말로, 짧은 영어는 낱말 첫머리만", () => {
  const first = (query: string) => searchGrammar("en", query).map((one) => one.key);
  assert.ok(first("관계부사").includes("g|relative-adverb"));
  assert.ok(first("사역동사").includes("g|causative"));
  assert.ok(first("despite").includes("g|prep-despite"));
  assert.ok(first("수동태").includes("g|3:6"));
  assert.ok(!first("we").includes("g|4:5"));
  assert.deepEqual(first("  "), []);
  assert.deepEqual(searchGrammar("th", "a"), []);
});

test("문법 카드마다 1~5단계가 있고, 단계 문법은 열쇠의 단계 그대로다", () => {
  for (const one of book) {
    assert.ok(one.stage >= 1 && one.stage <= 5, one.key);
    const own = /^g\|(\d):/.exec(one.key)?.[1];
    if (own) assert.equal(one.stage, Number(own), one.key);
  }
});
