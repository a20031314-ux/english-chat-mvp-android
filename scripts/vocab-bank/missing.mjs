/**
 * 앱에 든 영어 글에 나오는데 단어 사전에 없는 낱말 찾기(사용자 2027-01-01 "사전에 없는 단어, 표현등이 있으면 다 찾아서").
 *
 *   node --experimental-strip-types scripts/vocab-bank/missing.mjs                     없는 낱말(나온 횟수·자리·문장 하나)
 *   node --experimental-strip-types scripts/vocab-bank/missing.mjs --root <다른 폴더>   아직 합치지 않은 가지의 글도 같이(여러 번 가능)
 *   node --experimental-strip-types scripts/vocab-bank/missing.mjs --list <낱말.txt>    이 목록(한 줄에 하나)에서 없는 것도
 *   node --experimental-strip-types scripts/vocab-bank/missing.mjs --only reading --check   읽기 글만 보고, 없는 낱말이 있으면 실패(CI)
 *
 * 글: 시험 문제 · 오픽 질문과 스크립트 · 영상 학습 대사 · 읽기. 새 글을 넣는 커밋에서 돌려 보고, 없는 낱말은 뜻과 예문 둘을 쓴 카드로 만들어 more.mjs로 넣는다.
 * 넣기 전에 카드를 쓰지 않은 쪽(따로 띄운 세션)이 뜻·예문·해석을 한 번 검사하고, 통과한 카드만 넣는다.
 * 서버가 매일 올리는 뉴스는 이 스크립트가 아니라 src/lib/server/wordGrow.ts가 같은 일을 한다.
 * 이름·지명·소리 흉내·철자 조각은 en-skip.txt에 적어 다시 나오지 않게 한다.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { irregularForms } from "../../src/lib/curriculum/dictNotes.ts";
import { knownForm, missingForms } from "../../src/lib/curriculum/missingWords.ts";
import { loadBank } from "../../src/lib/curriculum/vocabBank.ts";

const here = new URL("../..", import.meta.url).pathname;
const args = process.argv.slice(2);
const values = (name) => args.flatMap((one, at) => (one === name ? [args[at + 1]] : []));
const roots = [here, ...values("--root").map((one) => `${one}/`)];
const SOURCES = [
  ["toeic", "src/lib/exam/toeic.json"],
  ["toefl", "src/lib/exam/toefl.json"],
  ["opic", "src/lib/exam/opic/study.json"],
  ["opic", "src/lib/exam/opic/situations.json"],
  ["opic", "src/lib/exam/opic/bank.ts"],
  ["scenes", "public/scenes/"],
  ["reading", "public/reading/"],
];
/** 글이 아닌 칸(열쇠·파일 이름·말한 사람). */
const NOT_TEXT = new Set(["id", "type", "point", "image", "audio", "video", "kind", "kinds", "w", "topic", "set", "script", "frames"]);
const KOREAN = /[가-힣]/;

function texts(value, out = []) {
  if (typeof value === "string") {
    if (!KOREAN.test(value)) out.push(value);
  } else if (Array.isArray(value)) for (const one of value) texts(one, out);
  // 낱말 완성 문제: 글 조각과 [앞 글자, 나머지]가 번갈아 — 이어 붙여 한 줄로.
  else if (Array.isArray(value?.parts) && value.parts.some(Array.isArray)) out.push(value.parts.flat().join(""));
  else if (value && typeof value === "object") for (const [key, one] of Object.entries(value)) if (!NOT_TEXT.has(key) || typeof one === "object" && key === "w") texts(one, out);
  return out;
}
/** 영어 글 줄 모두 [자리, 줄]. 같은 줄은 한 번. */
function corpus() {
  const seen = new Map();
  const only = values("--only");
  for (const root of roots) {
    for (const [name, path] of SOURCES) {
      if (only.length && !only.includes(name)) continue;
      if (!existsSync(root + path)) continue;
      const files = path.endsWith("/") ? readdirSync(root + path).filter((one) => one.endsWith(".json")).map((one) => path + one) : [path];
      for (const file of files) {
        const raw = readFileSync(root + file, "utf8");
        const lines = file.endsWith(".ts") ? [...raw.replace(/^\s*(\/?\*|\/\/).*$/gm, "").matchAll(/"([^"\n]{12,})"/g)].map((one) => one[1]) : texts(JSON.parse(raw));
        for (const line of lines) if (!seen.has(line)) seen.set(line, name);
      }
    }
  }
  return [...seen].map(([line, name]) => [name, line]);
}

const bank = await loadBank("en");
const have = new Set(bank.map((one) => one.w.toLowerCase()));
const traits = JSON.parse(readFileSync(`${here}src/lib/curriculum/word-traits/en.json`, "utf8"));
const irregular = new Map(Object.entries(irregularForms(traits)).map(([form, base]) => [form.toLowerCase(), base.toLowerCase()]));
const skipFile = new URL("en-skip.txt", import.meta.url);
const skip = new Set(existsSync(skipFile) ? readFileSync(skipFile, "utf8").split(/\s+/).filter(Boolean) : []);
const words = new Set([...have, ...skip]);
const known = (form) => knownForm(form, words, irregular);

{
  const found = new Map();
  for (const [name, line] of corpus()) {
    for (const { form } of missingForms(line, known)) {
      const one = found.get(form.toLowerCase()) ?? { n: 0, low: 0, from: new Set(), line };
      one.n += 1;
      if (form[0] !== form[0].toUpperCase()) one.low += 1;
      one.from.add(name);
      found.set(form.toLowerCase(), one);
    }
  }
  for (const file of values("--list")) {
    for (const word of readFileSync(file, "utf8").split(/\r?\n/)) {
      if (!word || known(word)) continue;
      const one = found.get(word.toLowerCase()) ?? { n: 0, low: 1, from: new Set(), line: "" };
      one.from.add(file.replace(/^.*\/|\.\w+$/g, ""));
      found.set(word.toLowerCase(), one);
    }
  }
  const rows = [...found].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]));
  for (const [word, one] of rows) console.log([word, one.n, one.low ? "" : "Aa", [...one.from].join(","), one.line.replace(/\s+/g, " ").slice(0, 110)].join("\t"));
  console.error(`없는 낱말 ${rows.length}`);
  if (args.includes("--check") && rows.length) process.exit(1);
}
