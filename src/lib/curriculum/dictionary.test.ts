import assert from "node:assert/strict";
import { test } from "node:test";
import { searchDictionary, type DictEntry } from "./dictionary.ts";

const entries: DictEntry[] = [
  { word: "time", pos: "noun", stage: 1, gloss: "시간" },
  { word: "sometimes", pos: "adv", stage: 2, gloss: "가끔" },
  { word: "学校", pos: "noun", reading: "がっこう", stage: 1, gloss: "학교" },
  { word: "perro", pos: "noun", stage: 1, gloss: "개" },
  { word: "ดี", pos: "adj", stage: 1 },
  { word: "ดู", pos: "verb", stage: 1 },
];

test("앞부분이 맞는 낱말이 먼저고, 뜻과 읽기로도 찾는다", () => {
  assert.deepEqual(searchDictionary(entries, "time").map((one) => one.word), ["time", "sometimes"]);
  assert.deepEqual(searchDictionary(entries, "학교").map((one) => one.word), ["学校"]);
  assert.deepEqual(searchDictionary(entries, "がっ").map((one) => one.word), ["学校"]);
  assert.deepEqual(searchDictionary(entries, "perr").map((one) => one.word), ["perro"]);
});

test("태국어 성조를 떼지 않아 ดี와 ดู는 다른 말이다", () => {
  assert.deepEqual(searchDictionary(entries, "ดี").map((one) => one.word), ["ดี"]);
  assert.deepEqual(searchDictionary(entries, "ดู").map((one) => one.word), ["ดู"]);
  assert.deepEqual(searchDictionary(entries, ""), []);
});

test("사전 예문 → 퀴즈 재료: 빈칸 조각이 문장에 그대로 든 것만, 셋까지 (띄어쓰기 없는 말·라틴 언어)", async () => {
  const { dictLinesOf } = await import("./wordSentencesLoad.ts");
  const book = {
    "w|猫": [
      { text: "猫が窓のそばで寝ている。", en: "The cat is sleeping by the window.", ko: "고양이가 창가에서 자고 있어요.", blank: "猫" },
      { text: "犬が好きです。", en: "I like dogs.", ko: "개를 좋아해요.", blank: "猫" },
    ],
    "w|comprar": [
      { text: "Ayer compré pan.", en: "I bought bread yesterday.", ko: "어제 빵을 샀어요.", blank: "compré" },
      { text: "Quiero comprar flores.", en: "I want to buy flowers.", ko: "꽃을 사고 싶어요." },
      { text: "Vamos a comprar.", en: "Let's buy.", ko: "사러 가자.", blank: "comprar" },
      { text: "Compramos todo.", en: "We bought everything.", ko: "다 샀어요.", blank: "Compramos" },
    ],
  };
  assert.deepEqual(dictLinesOf(book, "猫").map((line) => line.text), ["猫が窓のそばで寝ている。"]);
  const es = dictLinesOf(book, "comprar");
  assert.equal(es.length, 3);
  assert.deepEqual(es.map((line) => line.piece), ["compré", "comprar", "comprar"]);
  assert.deepEqual(dictLinesOf(null, "comprar"), []);
});

test("사전 예문 파일 14개 언어: 빈칸 조각이 문장 안에서 낱말 자리로 잡힌다(대소문자·활용 꼴 그대로)", async () => {
  const { readFileSync, readdirSync } = await import("node:fs");
  const { pieceAt } = await import("./quiz.ts");
  const dir = new URL("./word-sentences/", import.meta.url);
  const bad: string[] = [];
  for (const file of readdirSync(dir).filter((name) => name.endsWith(".json"))) {
    const language = file.replace(".json", "");
    const book = JSON.parse(readFileSync(new URL(file, dir), "utf8")) as Record<string, { text: string; blank: string }[]>;
    for (const [key, lines] of Object.entries(book)) {
      for (const line of lines) if (pieceAt(line.text, line.blank, language) < 0) bad.push(`${language} ${key}: ${line.text} [${line.blank}]`);
    }
  }
  assert.deepEqual(bad.slice(0, 20), []);
});

test("영어 표현은 모두 단계가 적혀 있고, 수업이 가르치는 표현은 그 단계다", async () => {
  const { loadPhraseStages } = await import("./phraseStages.ts");
  const { loadBank } = await import("./vocabBank.ts");
  const { ladderFor } = await import("./stages/index.ts");
  const { default: written } = await import("./dictionary/en-phrase-stages.json", { with: { type: "json" } });
  const of = await loadPhraseStages("en");
  const taught = new Map(ladderFor("en")!.stages.flatMap((stage) => stage.expressions.map((one) => [one.toLowerCase(), stage.order] as const)));
  const all = Object.values(written).flat();
  assert.equal(new Set(all).size, all.length, "두 단계에 적힌 표현 없음");
  const phrases = (await loadBank("en")).filter((one) => one.pos === "phrase").map((one) => one.w);
  const listed = new Set(all);
  assert.deepEqual(phrases.filter((one) => !listed.has(one) && !taught.has(one.toLowerCase())), []);
  for (const [one, stage] of taught) assert.equal(of(one), stage);
  // 적어 둔 표가 없는 언어(라틴 · 띄어쓰기 없는 말)와 저절로 더해진 표현은 확장.
  assert.equal(of("새로 더해진 표현"), 6);
  assert.equal((await loadPhraseStages("es"))("de nada en absoluto"), 6);
  assert.equal((await loadPhraseStages("ja"))("気になって仕方がない"), 6);
});
