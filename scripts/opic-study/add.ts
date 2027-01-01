#!/usr/bin/env node
/**
 * 스크립트 원고(scripts/opic-study/answers/*.txt)를 검사하고 앱 자료(src/lib/exam/opic/study.json)의 모범답안에 넣는다. 같은 문항이면 바꾼다.
 *
 *   node --experimental-strip-types scripts/opic-study/add.ts [--check]
 *
 * 원고: `## 문항id`, `? 떠올릴 것 / …`, `@등급`, 문장마다 `STEPS번호 영어 | 해석`(영어의 {…}는 바꿀 자리), 문단 사이 `-`, `+ 표현 = 뜻 ; …`.
 * 막는 것: 길이, 등급 셋, 표현이 어느 문장에도 없음, 다른 답과 같은 문장이나 여섯 낱말 넘게 이어지는 겹침, 카페가 다른 주제에 끼어듦.
 */
import fs from "node:fs";
import { ROLEPLAYS, TOPICS, type Angle } from "../../src/lib/exam/opic/bank.ts";
import { drillKindOf, drillPool } from "../../src/lib/exam/opic/drill.ts";
import { INTRO, type Weights } from "../../src/lib/exam/opic/mock.ts";
import { STEPS, attached, fill, type Model, type ModelAnswer, type Study } from "../../src/lib/exam/opic/study.ts";
import weights from "../../src/lib/exam/opic/weights.json" with { type: "json" };

const FILE = "src/lib/exam/opic/study.json";
const DIR = "scripts/opic-study/answers";
/** 등급마다 낱말 수. */
const LENGTH: Record<string, [number, number]> = { IM2: [38, 75], IH: [95, 160], AL: [140, 230] };
const SAME = 7;

const pool = new Map(drillPool({ mode: "only", kinds: [], topics: [], count: 1 }, 4, weights as Weights).map((item) => [item.question.id, item.question.text]));
const questionOf = (id: string) => (id === INTRO ? "Please tell me a little about yourself." : TOPICS.find((one) => one.id === id.split(":")[0])?.full[id.split(":")[1] as Angle] ?? pool.get(id) ?? (id.endsWith(":RP") ? ROLEPLAYS.find((one) => one.id === id.split(":")[0])?.experience : undefined));

/** 화면에 보일 주제 — 롤플레이는 상황과 겹치는 주제. */
const topicOf = (id: string): string => {
  const head = id.split(":")[0]!;
  return head === "gym" ? "health" : ROLEPLAYS.find((one) => one.id === head)?.overlaps[0] ?? head;
};

const problems: string[] = [];
const models: Model[] = [];
for (const name of fs.readdirSync(DIR).filter((one) => one.endsWith(".txt")).sort()) {
  let model: Model | null = null;
  let answer: ModelAnswer | null = null;
  let p = 1;
  for (const [at, raw] of fs.readFileSync(`${DIR}/${name}`, "utf8").split("\n").entries()) {
    const line = raw.trim();
    const bad = (what: string) => problems.push(`${name}:${at + 1} ${what}`);
    if (!line) continue;
    if (line.startsWith("## ")) {
      const id = line.slice(3).trim();
      const question = questionOf(id);
      if (!question) bad(`모르는 문항 ${id}`);
      if (models.some((one) => one.id === id)) bad(`두 번 쓴 문항 ${id}`);
      models.push((model = { id, kind: drillKindOf(id) ?? "intro", topic: topicOf(id), question: question ?? "", asks: [], answers: [] }));
    } else if (line.startsWith("? ")) model!.asks = line.slice(2).split("/").map((one) => one.trim());
    else if (line.startsWith("@")) {
      p = 1;
      model!.answers.push((answer = { grade: line.slice(1), lines: [], frames: [], words: [] }));
    } else if (line === "-") p += 1;
    else if (line.startsWith("+ ")) answer!.words = line.slice(2).split(" ; ").map((one) => ({ en: one.split(" = ")[0]!.trim(), ko: one.split(" = ")[1]?.trim() ?? "" }));
    else {
      const found = line.match(/^(\d+) (.+?) \| (.+)$/);
      if (!found || !STEPS[Number(found[1])]) bad(`읽지 못한 줄: ${line.slice(0, 60)}`);
      else answer!.lines.push({ p, step: Number(found[1]), en: found[2]!, ko: found[3]! });
      if (/\{[^}]*\//.test(line)) bad("바꿀 자리에 /");
      if (found && !/[가-힣]/.test(found[3]!)) bad("해석이 한국어가 아님");
    }
  }
}

const wordsOf = (text: string) => text.toLowerCase().replace(/’/g, "'").match(/[a-z0-9']+/g) ?? [];
const plain = (one: ModelAnswer) => one.lines.map((line) => fill(line.en, []));
for (const model of models) {
  const where = (one: ModelAnswer) => `${model.id} ${one.grade}`;
  if (model.answers.map((one) => one.grade).join() !== "IM2,IH,AL") problems.push(`${model.id} 등급이 IM2·IH·AL이 아님`);
  if (model.asks.length !== 4) problems.push(`${model.id} 떠올릴 것이 넷이 아님`);
  for (const one of model.answers) {
    const count = wordsOf(plain(one).join(" ")).length;
    const [low, high] = LENGTH[one.grade] ?? [0, 0];
    if (count < low || count > high) problems.push(`${where(one)} ${count}낱말`);
    if (one.words.some((word) => !word.ko) || !one.words.length) problems.push(`${where(one)} 표현의 뜻이 없음`);
    if (attached(one.lines, one.words).flat().length !== one.words.length) problems.push(`${where(one)} 어느 문장에도 없는 표현`);
    if (!["cafes", "cafeorder"].includes(model.topic) && /\bcaf[eé]|coffee/i.test(plain(one).join(" "))) problems.push(`${where(one)} 카페 이야기`);
  }
}

const study = JSON.parse(fs.readFileSync(FILE, "utf8")) as Study;
const mine = new Set(models.map((one) => one.id));
const all = [...study.models.filter((one) => !mine.has(one.id)), ...models];
/** 다른 문항의 답과 이어진 낱말이 겹치는지. */
const seen = new Map<string, string>();
for (const model of all) {
  const here = new Set<string>();
  for (const one of model.answers) for (const text of plain(one)) {
    const words = wordsOf(text);
    for (let at = 0; at + SAME <= words.length; at += 1) here.add(words.slice(at, at + SAME).join(" "));
  }
  for (const run of here) {
    const other = seen.get(run);
    if (other && mine.has(model.id)) problems.push(`${model.id} ↔ ${other}: ${run}`);
    seen.set(run, model.id);
  }
}

const lines = models.flatMap((model) => model.answers.flatMap((one) => one.lines)).length;
console.log(`원고 ${models.length}문항 · 답안 ${models.length * 3} · 문장 ${lines}, 앱 전체 ${all.length}문항`);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
if (!process.argv.includes("--check")) {
  const text = (list: readonly unknown[]) => list.map((one) => JSON.stringify(one)).join(",\n");
  fs.writeFileSync(FILE, `{"frames":[\n${text(study.frames)}\n],\n"models":[\n${text(all)}\n]}\n`);
}
