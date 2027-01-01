/**
 * 읽기 탭 자료 만들기 — scripts/reading/works/<작품>.txt → src/lib/reading/works.json(목록) + public/reading/<작품>-<번호>.json(글).
 *   node scripts/reading/build.mjs          만든다
 *   node scripts/reading/build.mjs --check  원본과 맞는지만
 *
 * 원본 한 파일 = 작품 하나. 머리는 "이름: 값" 줄, "# 제목"마다 한 편(제목이 없으면 번호로), 빈 줄이 문단.
 *   영어 문장
 *   = 한국어 해석
 *   ~ 어려운 낱말=뜻; 낱말=뜻            (누르면 먼저 나오는 뜻)
 *   * 표현=뜻:언제 쓰는 말인지            (📕 밑줄)
 * 분류(level·topic·words·grammar)와 출처(url·license)는 목록과 글 끝에 쓴다.
 */
import { readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

const root = new URL("../..", import.meta.url).pathname;
const from = `${root}scripts/reading/works/`;
const to = `${root}public/reading/`;
const FIELDS = ["kind", "title", "author", "year", "url", "license", "level", "topic", "words", "grammar"];
/** 목록 차례 — 쉬운 것부터, 같은 수준은 이 차례. 여기 없는 작품은 뒤에. */
const ORDER = ["aesop", "sleep", "light", "cost", "magi", "dogs", "facebook", "wild"];

/** 자료 종류 — 문학(소설·우화·수필), 독서(교양서·교과서), 뉴스(Global Voices 기사), 논문. `lib/reading/reading.ts` KINDS와 같음. */
const KINDS = ["literature", "general", "news", "paper"];

const has = (text, piece) => new RegExp(`(?<![\\p{L}\\p{N}])${piece.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu").test(text);

function parse(id, source) {
  const head = {};
  const parts = [];
  let paragraph = null;
  let line = null;
  const fail = (why) => {
    throw new Error(`${id}: ${why} — ${line?.t ?? ""}`);
  };
  for (const raw of source.split("\n")) {
    const row = raw.trim();
    if (row.startsWith("#")) {
      parts.push({ title: row.slice(1).trim(), ps: [] });
      paragraph = line = null;
    } else if (!parts.length) {
      const at = row.indexOf(":");
      if (at > 0) head[row.slice(0, at)] = row.slice(at + 1).trim();
    } else if (!row) {
      paragraph = null;
    } else if (row.startsWith("= ")) {
      if (!line || line.k) fail("해석 자리");
      line.k = row.slice(2);
    } else if (row.startsWith("~ ")) {
      line.w = row.slice(2).split(";").map((one) => {
        const [form, ko] = one.split("=").map((piece) => piece.trim());
        if (!ko || !has(line.t, form)) fail(`낱말 ${form}`);
        return [form, ko];
      });
    } else if (row.startsWith("* ")) {
      const [, phrase, ko, note] = row.slice(2).match(/^([^=]+)=([^:]+):(.+)$/) ?? fail(`주석 ${row}`);
      if (!line.t.includes(phrase)) fail(`주석 ${phrase}`);
      (line.n ??= []).push([phrase, ko.trim(), note.trim()]);
    } else {
      if (line && !line.k) fail("해석이 없음");
      if (!paragraph) parts.at(-1).ps.push((paragraph = []));
      paragraph.push((line = { t: row }));
    }
  }
  if (!line?.k) fail("해석이 없음");
  for (const field of FIELDS) if (!head[field]) fail(field);
  if (head.kind === "news" && !(head.date && head.publisher)) fail("date · publisher");
  if (!KINDS.includes(head.kind)) fail(`kind ${head.kind}`);
  return { head, parts };
}

const files = new Map();
const ids = readdirSync(from).filter((name) => name.endsWith(".txt")).map((name) => basename(name, ".txt"));
const rank = (id) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);
const works = ids.map((id) => {
  const { head, parts } = parse(id, readFileSync(`${from}${id}.txt`, "utf8"));
  parts.forEach((part, index) => files.set(`${to}${id}-${index + 1}.json`, JSON.stringify({ id: `${id}-${index + 1}`, ps: part.ps })));
  return {
    id,
    ...head,
    year: Number(head.year),
    level: Number(head.level),
    grammar: head.grammar.split(/\s+/),
    parts: parts.map((part) => ({ ...(part.title ? { title: part.title } : {}), first: part.ps[0][0].t })),
  };
});
works.sort((a, b) => a.level - b.level || rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
files.set(`${root}src/lib/reading/works.json`, `${JSON.stringify(works, null, 1)}\n`);

if (process.argv.includes("--check")) {
  const read = (path) => {
    try {
      return readFileSync(path, "utf8");
    } catch {
      return null;
    }
  };
  const stale = [...files].filter(([path, text]) => read(path) !== text).map(([path]) => basename(path));
  if (stale.length) {
    console.error(`읽기 자료가 원본과 다름: ${stale.join(", ")} — node scripts/reading/build.mjs`);
    process.exit(1);
  }
} else {
  for (const name of readdirSync(to)) if (!files.has(to + name)) unlinkSync(to + name);
  for (const [path, text] of files) writeFileSync(path, text);
  console.log(`작품 ${works.length} · 글 ${files.size - 1}`);
}
