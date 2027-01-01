/**
 * 단어 사전에 카드 더하기(영어) — missing.mjs가 찾은 낱말·표현에 뜻과 예문 둘을 쓴 다음 넣는다.
 *
 *   node --experimental-strip-types scripts/vocab-bank/more.mjs <카드.json> [--check]     --check는 검사만
 *
 * 카드.json: [{ "w", "pos", "topic", "ko": 한국어 뜻, "f"?: 불규칙 꼴({ past, pp } · { pl }), "ex": [{ "text", "ko", "blank", "src"? }, …2] }]
 *   pos = noun·verb·adj·adv·prep·pron·num·interj 또는 phrase(여러 낱말 표현), topic = vocabBank.ts TOPICS.
 * 넣는 곳: vocab/en.ts(끝에만 — 순위가 단계와 서버 카드 묶음의 열쇠라 가운데에 끼우지 않는다) · dictionary/en-gloss.json · word-sentences/en.json · word-traits/en.json.
 * 이미 있는 낱말은 건너뛴다. 카드 하나라도 검사에 걸리면 아무것도 넣지 않는다.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pieceAt, pieceTwice } from "../../src/lib/curriculum/quiz.ts";
import { loadBank, TOPICS } from "../../src/lib/curriculum/vocabBank.ts";

const dir = new URL("../../src/lib/curriculum/", import.meta.url);
const read = (path) => readFileSync(new URL(path, dir), "utf8");
const json = (path) => JSON.parse(read(path));
const POS = new Set(["noun", "verb", "adj", "adv", "prep", "pron", "num", "interj", "conj", "phrase"]);
const sorted = (book) => Object.fromEntries(Object.entries(book).sort(([a], [b]) => a.localeCompare(b)));

const [file] = process.argv.slice(2).filter((one) => !one.startsWith("--"));
const have = new Set((await loadBank("en")).map((one) => one.w.toLowerCase()));
const gloss = json("dictionary/en-gloss.json");
const book = json("word-sentences/en.json");
const traits = json("word-traits/en.json");

function wrong(line) {
  if (!line.text || !line.blank || line.blank === line.text) return "빈칸";
  if (/\d/.test(line.text) || line.text.length > 140) return "숫자·길이";
  if (pieceAt(line.text, line.blank, "en") < 0 || pieceTwice(line.text, line.blank, "en")) return "빈칸 자리";
  if (!/\p{Script=Hangul}/u.test(line.ko) || line.ko.toLowerCase().includes(line.blank.toLowerCase())) return "한국어 뜻";
  if (/\b(the word|this word|means that|phrase)\b/i.test(line.text)) return "설명문";
  return "";
}

const bad = [];
const rows = [];
for (const card of JSON.parse(readFileSync(file, "utf8"))) {
  if (have.has(card.w.toLowerCase())) continue;
  have.add(card.w.toLowerCase());
  if (!POS.has(card.pos) || card.pos === "phrase" && !card.w.includes(" ")) bad.push(`${card.w}: 품사 ${card.pos}`);
  if (!TOPICS.includes(card.topic)) bad.push(`${card.w}: 주제 ${card.topic}`);
  if (!/\p{Script=Hangul}/u.test(card.ko)) bad.push(`${card.w}: 뜻`);
  if (card.ex.length !== 2 || card.ex[0].text === card.ex[1].text) bad.push(`${card.w}: 예문 둘`);
  for (const line of card.ex) if (wrong(line)) bad.push(`${card.w}: ${wrong(line)} — ${line.text} [${line.blank}]`);
  rows.push(`  ${JSON.stringify([card.w, card.pos, card.topic]).replaceAll('","', '", "')},\n`);
  gloss[card.w] = card.ko;
  book[`w|${card.w}`] = card.ex.map(({ text, ko, blank, src }) => ({ text, en: text, ko, blank, ...(src ? { src } : {}) }));
  if (card.f) traits[card.w] = { ...traits[card.w], f: card.f };
}
if (bad.length) {
  console.error(bad.join("\n"));
  process.exit(1);
}
if (!process.argv.includes("--check") && rows.length) {
  writeFileSync(new URL("vocab/en.ts", dir), read("vocab/en.ts").replace(/\];\s*$/, () => `${rows.join("")}];\n`));
  writeFileSync(new URL("dictionary/en-gloss.json", dir), JSON.stringify(sorted(gloss)) + (read("dictionary/en-gloss.json").endsWith("\n") ? "\n" : ""));
  writeFileSync(new URL("word-sentences/en.json", dir), `${JSON.stringify(sorted(book), null, 1)}\n`);
  writeFileSync(new URL("word-traits/en.json", dir), JSON.stringify(sorted(traits)) + (read("word-traits/en.json").endsWith("\n") ? "\n" : ""));
}
console.log(`${process.argv.includes("--check") ? "검사" : "넣음"} ${rows.length}`);
