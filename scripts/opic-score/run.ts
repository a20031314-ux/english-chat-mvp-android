#!/usr/bin/env node
/**
 * 오픽 규칙 채점(src/lib/exam/opic/rules.ts)을 지금 방식(report 한 번에 등급까지)과 견준다. 시험 답은 answers.json, 묶음은 cases.ts.
 *
 *   node --experimental-strip-types scripts/opic-score/run.ts
 *       모델 없이 — AI의 예/아니오 자리에 가정을 넣는다. 규칙과 등급 계산만 보는 것이지 채점의 정확도가 아니다.
 *   node --experimental-strip-types scripts/opic-score/run.ts --server https://… [--only IM2,IH]
 *       환경 변수 OPS_KEY(운영자 키)가 있어야 한다. 그 서버에서 두 방식을 실제로 돌려 나란히 적는다(모의고사 한 묶음에 AI 비용 70원쯤). 결과는 tmp/opic-score/에.
 *       끝나면 node scripts/sim-users/forget.mjs opic- 로 점검용 id(simcheck-opic-…)를 지운다.
 */
import fs from "node:fs";
import { GRADES, gradeRange, isAnswered, type AnswerNotes, type Grade, type Report } from "../../src/lib/exam/opic/analysis.ts";
import { gradeOf, type Scored, type Verdict } from "../../src/lib/exam/opic/rules.ts";
import { assumed, CASES, factsOf, type Case } from "./cases.ts";

const option = (name: string) => {
  const at = process.argv.indexOf(name);
  return at < 0 ? null : process.argv[at + 1] ?? "";
};
const server = option("--server")?.replace(/\/$/, "");
const only = option("--only")?.split(",");
const cases = CASES.filter((one) => !only || only.some((word) => one.name.includes(word)));
const hits = (range: string, one: Case) => {
  const [low, high = low] = range.split(" – ").map((grade) => GRADES.indexOf(grade as Grade));
  return GRADES.slice(low!, high! + 1).some((grade) => one.expect.includes(grade)) ? "✓" : "✗";
};

async function ask<T>(user: string, body: unknown): Promise<T> {
  const response = await fetch(`${server}/api/exam/opic/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-rc-user": user, "x-ops-key": process.env.OPS_KEY ?? "" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${response.status} ${(await response.text()).slice(0, 200)}`);
  return (await response.json()) as T;
}

async function onServer(one: Case, at: number) {
  const user = `simcheck-opic-${at}`;
  const facts = factsOf(one.turns);
  const items = one.turns.map(({ question, heard }) => ({ kind: question.kind, question: question.text, answer: isAnswered(heard) ? heard.text : "", seconds: heard.seconds, pauses: heard.pauses, unsure: heard.unsure }));
  const [report, notes] = await Promise.all([
    ask<Report>(user, { part: "report", nativeLanguage: "ko", items }),
    Promise.all(items.map((item) => (item.answer ? ask<AnswerNotes & { verdict: Verdict | null }>(user, { part: "answer", checks: true, nativeLanguage: "ko", items: [item] }) : null))),
  ]);
  const rows = one.turns.map(({ question }, index): Scored => ({ question, facts: facts[index]!, verdict: notes[index]?.verdict ?? null }));
  return { now: gradeRange(report), rows, lost: rows.filter((row) => row.facts.answered && !row.verdict).length, report, notes };
}

const saved: unknown[] = [];
for (const [at, one] of cases.entries()) {
  const run = server ? await onServer(one, at) : null;
  const rows = run?.rows ?? assumed(one);
  const outcome = gradeOf(rows);
  const range = gradeRange(outcome);
  const bare = gradeRange(gradeOf(rows.map((row) => ({ ...row, verdict: null }))));
  console.log(
    [
      one.name,
      `나와야 할 등급 ${one.expect.join("·")}`,
      `규칙 채점 ${range} ${hits(range, one)}`,
      ...(run ? [`지금 방식 ${run.now} ${hits(run.now, one)}`, ...(run.lost ? [`예/아니오를 못 받은 문항 ${run.lost}`] : [])] : [`예/아니오 없이 ${bare}`]),
      outcome.doubts.length ? `다시 볼 문항 ${outcome.again.map((index) => index + 1).join("·")} (${outcome.doubts.join(", ")})` : "다시 볼 것 없음",
    ].join(" │ "),
  );
  saved.push({ name: one.name, expect: one.expect, outcome, ...(run ? { now: run.now, report: run.report, notes: run.notes } : {}) });
}
if (server) {
  fs.mkdirSync("tmp/opic-score", { recursive: true });
  fs.writeFileSync("tmp/opic-score/result.json", JSON.stringify(saved, null, 1));
} else console.log("\n예/아니오는 가정이다. 실제 AI 판단과 견주려면 --server.");
