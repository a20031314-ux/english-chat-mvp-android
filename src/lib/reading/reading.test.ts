import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test, { beforeEach } from "node:test";
import type { DictEntry } from "../curriculum/dictionary.ts";
import { headOf } from "./lookup.ts";
import { choicesOf, findWorks, finishPart, FIRST, glossIn, GROUPS, KINDS, keepSpot, mergeReading, nextPart, partIds, partOf, readingNow, readingRows, readPlace, segmentsOf, workDone, WORKS, wordSpans, type Piece } from "./reading.ts";

const root = new URL("../../../", import.meta.url).pathname;
const piece = (id: string) => JSON.parse(readFileSync(`${root}public/reading/${id}.json`, "utf8")) as Piece;
const ids = WORKS.flatMap(partIds);

beforeEach(() => {
  const phone = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", { value: { getItem: (key: string) => phone.get(key) ?? null, setItem: (key: string, value: string) => void phone.set(key, value), removeItem: (key: string) => void phone.delete(key) }, configurable: true });
});

test("자료가 원본과 같고, 모든 문장에 해석이 있고, 낱말 뜻과 주석은 그 문장에 나오는 말", () => {
  execFileSync("node", [`${root}scripts/reading/build.mjs`, "--check"]);
  for (const id of ids) {
    const lines = piece(id).ps.flat();
    const count = lines.reduce((sum, line) => sum + line.t.split(/\s+/).length, 0);
    assert.ok(count >= 90 && count <= 500, `${id} ${count}`);
    assert.equal(partOf(id)!.first, lines[0]!.t);
    for (const line of lines) {
      assert.match(line.k, /\p{Script=Hangul}/u, line.t);
      // 나눌 때 섞여 들어온 쪽 머리글·인용 번호가 없나.
      assert.doesNotMatch(line.t, /\[\d|\s{2}|Chapter \d|-\s(?!(to|and|or)\b)[a-z]/, line.t);
      for (const [form] of line.w ?? []) assert.ok(wordSpans(line.t).some(({ start, end }) => glossIn({ w: [[form, "x"]] }, line.t.slice(start, end))), `${form} — ${line.t}`);
      for (const [phrase, , note] of line.n ?? []) assert.ok(line.t.includes(phrase) && /[가-힣]/.test(note), phrase);
    }
  }
});

test("출처 — CC BY는 이용 조건 주소가 있고, 같은 조건 공유(SA)나 비영리(NC)는 없음", () => {
  for (const work of WORKS) {
    assert.match(work.url, /^https:\/\//);
    assert.match(work.license, /^(public domain|CC BY( [34]\.0)?)$/, work.id);
    assert.equal(Boolean(work.licenseUrl), work.license !== "public domain", work.id);
  }
});

test("분류 값마다 화면 이름이 있음", () => {
  const source = readFileSync(`${root}src/components/reading/ReadingTab.tsx`, "utf8");
  for (const group of GROUPS) {
    const names = source.match(new RegExp(`\\n  ${group}: \\{([^}]+)\\}`))![1]!;
    for (const value of WORKS.flatMap((work) => (group === "grammar" ? work.grammar : [String(work[group])]))) assert.match(names, new RegExp(`(^|[ ,])${value}:`), `${group} ${value}`);
  }
});

test("고르기 — 갈래끼리 겹쳐 걸리고, 고르면 빈 화면이 되는 값은 나오지 않음", () => {
  const easy = findWorks("literature", { level: "1" });
  assert.ok(easy.some((work) => work.id === "aesop") && easy.every((work) => work.kind === "literature" && String(work.level) === "1"));
  assert.ok(WORKS.every((work) => KINDS.includes(work.kind)));
  for (const kind of KINDS) for (const level of ["1", "2", "3"]) {
    for (const topic of choicesOf(kind, { level }, "topic", ["story", "science", "mind", "society"])) assert.ok(findWorks(kind, { level, topic }).length, `${kind} ${level} ${topic}`);
  }
});

test("문장 조각은 이어 붙이면 원문 그대로, 붙임표로 이은 말은 한 낱말", () => {
  for (const id of ids) for (const line of piece(id).ps.flat()) {
    const segments = segmentsOf(line);
    assert.equal(segments.flatMap((one) => one.tokens.map((token) => token.text)).join(""), line.t);
    assert.equal(segments.filter((one) => one.note !== null).length, line.n?.length ?? 0, line.t);
  }
  const words = (text: string) => wordSpans(text).map(({ start, end }) => text.slice(start, end));
  assert.deepEqual(words("One light-year, isn’t it?"), ["One", "light-year", "isn’t", "it"]);
  // 띄어쓰기 없는 언어와 영어 아닌 라틴 언어.
  assert.ok(words("私は競走が好きです。").includes("競走"));
  assert.deepEqual(words("¿Mañana, corazón?"), ["Mañana", "corazón"]);
});

test("원래 꼴 — 불규칙 꼴이 먼저, 사전에 없으면 없음", () => {
  const bank = new Map(["leave", "left", "boast", "race"].map((word) => [word, { word, pos: "", stage: 1 } satisfies DictEntry]));
  const irregular = new Map([["left", "leave"]]);
  const head = (form: string) => headOf(form, bank, irregular)?.word ?? null;
  assert.deepEqual(["left", "boasting", "Race", "parsimony"].map(head), ["leave", "boast", "race", null]);
});

test("읽던 자리 — 처음엔 첫 글, 읽으면 그 문장, 다 읽으면 다음 편으로", () => {
  assert.equal(readingNow().id, FIRST);
  assert.equal(readingNow().at, 0);
  keepSpot("magi-2", 3, "Suddenly she whirled.");
  assert.deepEqual([readingNow().id, readingNow().line, readPlace().now!.s], ["magi-2", "Suddenly she whirled.", 3]);
  const magi = partOf("magi-1")!.work;
  assert.equal(nextPart("magi-1", []), "magi-2");
  for (const id of partIds(magi)) finishPart(id);
  assert.ok(workDone(magi, readPlace().done));
  const next = nextPart("magi-7", readPlace().done)!;
  assert.notEqual(partOf(next)!.work, magi);
  assert.equal(partOf(next)!.work.kind, "literature");
  assert.equal(nextPart("magi-7", ids), null);
});

test("계정에서 받은 것과 합치기 — 다 읽은 글은 더해지고, 없어진 글은 버림", () => {
  finishPart("aesop-1");
  mergeReading([["r:now", { id: "dogs-1", s: 2, line: "Dogs.", at: 9 }], ["r:aesop-2", { id: "aesop-2" }], ["r:gone-1", { id: "gone-1" }]]);
  assert.deepEqual(readPlace(), { now: { id: "dogs-1", s: 2, line: "Dogs.", at: 9 }, done: ["aesop-1", "aesop-2"] });
  assert.deepEqual(readingRows().map(([key]) => key), ["r:now", "r:aesop-1", "r:aesop-2"]);
});

test("서버가 더한 뉴스 — 목록에 섞이고, 내려가도 읽은 기록은 남고, 읽던 글은 첫 글로", () => {
  const work = { id: "gv9", kind: "news", title: "T", author: "A", year: 2026, date: "2026-12-30", publisher: "Global Voices", added: "2027-01-02", url: "https://x", license: "CC BY 3.0", level: 2, topic: "culture", words: "basic", grammar: ["past"], parts: [{ first: "One." }] };
  localStorage.setItem("readNews.v1", JSON.stringify([work, { id: "gv10" }]));
  assert.equal(findWorks("news", {})[0]!.id, "gv9");
  assert.equal(partOf("gv10-1"), null);
  keepSpot("gv9-1", 0, "One.");
  finishPart("gv9-1");
  assert.equal(readingNow().id, "gv9-1");
  assert.notEqual(partOf(nextPart("gv9-1", ["gv9-1"])!)!.work.id, "gv9");
  localStorage.setItem("readNews.v1", "[]");
  assert.equal(readingNow().id, FIRST);
  assert.deepEqual(readPlace().done, ["gv9-1"]);
});
