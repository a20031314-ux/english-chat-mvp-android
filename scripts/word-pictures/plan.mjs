/**
 * 눈에 보이는 명사 그림 계획.
 * 영어 명사를 그림 하나로 두고, 한국어 짧은 뜻이 같은 말과
 * 다른 언어에서 철자가 같은 말에 그 그림을 붙인다.
 * 실행: node scripts/word-pictures/plan.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { WORDS as en } from "../../src/lib/curriculum/vocab/en.ts";
import { WORDS as es } from "../../src/lib/curriculum/vocab/es.ts";
import { WORDS as ja } from "../../src/lib/curriculum/vocab/ja.ts";
import { WORDS as it } from "../../src/lib/curriculum/vocab/it.ts";
import { WORDS as fr } from "../../src/lib/curriculum/vocab/fr.ts";
import { WORDS as id } from "../../src/lib/curriculum/vocab/id.ts";
import { WORDS as ko } from "../../src/lib/curriculum/vocab/ko.ts";
import { WORDS as pt } from "../../src/lib/curriculum/vocab/pt.ts";
import { WORDS as vi } from "../../src/lib/curriculum/vocab/vi.ts";
import { WORDS as ar } from "../../src/lib/curriculum/vocab/ar.ts";
import { WORDS as hi } from "../../src/lib/curriculum/vocab/hi.ts";
import { WORDS as ru } from "../../src/lib/curriculum/vocab/ru.ts";
import { WORDS as th } from "../../src/lib/curriculum/vocab/th.ts";
import { WORDS as zh } from "../../src/lib/curriculum/vocab/zh.ts";

const TOPICS = new Set(["food", "home", "nature", "people", "travel", "shopping", "health", "work"]);
const READING = new Set(["ja", "zh"]);
const BANKS = { en, es, ja, it, fr, id, ko, pt, vi, ar, hi, ru, th, zh };

/** 그림이 뜻을 가리지 못하거나, 학습 카드로 그리지 않을 말. */
const SKIP = new Set([
  "rape", "corpse", "murder", "murderer", "suicide", "torture", "terrorist",
  "assault", "slave", "virgin", "sex", "sexual", "sexy", "naked", "breast",
  "butt", "porn", "drug", "cocaine", "heroin",
]);

function nouns(lang, rows) {
  const posAt = READING.has(lang) ? 2 : 1;
  const topicAt = posAt + 1;
  const out = [];
  for (const row of rows) {
    if (row[posAt] !== "noun" || !TOPICS.has(row[topicAt])) continue;
    out.push(row[0]);
  }
  return out;
}

const gloss = JSON.parse(readFileSync(new URL("../../src/lib/curriculum/dictionary/en-gloss.json", import.meta.url), "utf8"));
const enNouns = nouns("en", en).filter((word) => !SKIP.has(word));

/** 같은 한국어 뜻은 그림 하나. 대표는 빈도 앞쪽(목록 앞). */
const byGloss = new Map();
for (const word of enNouns) {
  const meaning = (gloss[word] ?? "").trim();
  const key = meaning || word;
  if (!byGloss.has(key)) byGloss.set(key, []);
  byGloss.get(key).push(word);
}

const concepts = [];
for (const [meaning, words] of byGloss) {
  const id = words[0];
  concepts.push({
    id,
    file: `${id}.jpg`,
    en: words,
    gloss: gloss[id] ?? "",
    words: { en: words },
  });
}

const byId = new Map(concepts.map((one) => [one.id, one]));
const glossToId = new Map();
const tokenToId = new Map();
for (const one of concepts) {
  const parts = (one.gloss || one.id).split(",").map((part) => part.trim()).filter(Boolean);
  for (const part of parts) if (!glossToId.has(part)) glossToId.set(part, one.id);
  for (const word of one.en) if (!tokenToId.has(word)) tokenToId.set(word, one.id);
}

function conceptIn(token) {
  const lower = token.toLocaleLowerCase();
  if (tokenToId.has(lower)) return tokenToId.get(lower);
  if (lower.endsWith("ies") && tokenToId.has(`${lower.slice(0, -3)}y`)) return tokenToId.get(`${lower.slice(0, -3)}y`);
  if (lower.endsWith("es") && tokenToId.has(lower.slice(0, -2))) return tokenToId.get(lower.slice(0, -2));
  if (lower.endsWith("s") && tokenToId.has(lower.slice(0, -1))) return tokenToId.get(lower.slice(0, -1));
  return undefined;
}

const KO_PARTICLE = /^(에서|으로|부터|까지|처럼|보다|하고|을|를|이|가|은|는|도|에|로|와|과|의|만|께|요|들)/;

function koHasGloss(sentence, meaning) {
  const parts = meaning.split(",").map((part) => part.trim()).filter((part) => part.length >= 2);
  if (!parts.length) return false;
  const tokens = String(sentence).split(/\s+/);
  return parts.some((part) => tokens.some((token) => token === part || (token.startsWith(part) && KO_PARTICLE.test(token.slice(part.length)))));
}

function fromSentences(sentences) {
  const lines = (sentences ?? []).filter((line) => line && line.en && line.ko);
  if (lines.length < 2) return undefined;
  const score = new Map();
  for (const line of lines) {
    const seen = new Set();
    for (const token of String(line.en).match(/[A-Za-z]+/g) ?? []) {
      const id = conceptIn(token);
      const meaning = id ? byId.get(id)?.gloss : "";
      if (id && meaning && koHasGloss(line.ko, meaning) && !seen.has(id)) {
        seen.add(id);
        score.set(id, (score.get(id) ?? 0) + 1);
      }
    }
  }
  // 영어 예문과 한국어 뜻풀이가 예문마다 맞고, 그런 그림이 하나일 때만.
  const winners = [...score.entries()].filter(([, count]) => count === lines.length);
  if (winners.length !== 1) return undefined;
  return winners[0][0];
}

for (const [lang, rows] of Object.entries(BANKS)) {
  if (lang === "en") continue;
  const sentences = JSON.parse(readFileSync(new URL(`../../src/lib/curriculum/word-sentences/${lang}.json`, import.meta.url), "utf8"));
  for (const word of nouns(lang, rows)) {
    const fromGloss = lang === "ko" ? glossToId.get(word) : glossToId.get(word.toLocaleLowerCase());
    const fromLine = fromSentences(sentences[`w|${word}`] ?? []);
    const id = fromGloss ?? fromLine;
    if (!id) continue;
    const bucket = byId.get(id).words;
    const list = (bucket[lang] ??= []);
    if (!list.includes(word)) list.push(word);
  }
}

const linked = {};
for (const lang of Object.keys(BANKS)) {
  linked[lang] = concepts.reduce((sum, one) => sum + (one.words[lang]?.length ?? 0), 0);
}

mkdirSync(new URL("../../src/lib/curriculum/", import.meta.url), { recursive: true });
const map = {
  note: "눈에 보이는 명사 그림. id가 영어 대표 말이고, words는 그 그림을 쓰는 언어별 낱말.",
  topics: [...TOPICS],
  concepts: concepts.map(({ id, file, gloss: meaning, words }) => ({ id, file, gloss: meaning, words })),
};
writeFileSync(new URL("../../src/lib/curriculum/wordPictures.json", import.meta.url), JSON.stringify(map));
mkdirSync(new URL("../../tmp/word-pictures/", import.meta.url), { recursive: true });
writeFileSync(
  new URL("../../tmp/word-pictures/todo.json", import.meta.url),
  JSON.stringify(concepts.map(({ id, file, gloss: meaning, en: words }) => ({ id, file, gloss: meaning, also: words.slice(1) })), null, 0),
);
const apple = concepts.find((one) => one.id === "apple");
const watch = ["りんご", "사과", "휴대폰", "自称", "hombre", "男"];
const found = {};
for (const word of watch) {
  found[word] = concepts.find((one) => Object.values(one.words).some((list) => list.includes(word)))?.id ?? null;
}
console.log(JSON.stringify({ concepts: concepts.length, linked, apple: apple?.words, found }, null, 2));
