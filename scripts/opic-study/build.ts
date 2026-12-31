#!/usr/bin/env node
/**
 * 오픽 스크립트 공부 자료(src/lib/exam/opic/study.json)를 만든다 — 문장 모음과 모범답안에서 앱이 쓰는 칸만.
 *
 *   node --experimental-strip-types scripts/opic-study/build.ts <opic-sentence-bank.json> <opic-model-answers.json>
 *
 * 두 원본은 프로젝트 파일에 있다(저장소에는 결과만). 바꿔 끼울 자리는 {가/나/다}, 모범답안은 {원래 말}.
 */
import fs from "node:fs";
import { TOPICS } from "../../src/lib/exam/opic/bank.ts";
import type { DrillKind } from "../../src/lib/exam/opic/drill.ts";
import { STEPS, type Frame, type Model, type Study } from "../../src/lib/exam/opic/study.ts";
import { TOPIC_NAME } from "../../src/lib/exam/opic/survey.ts";

const [bankPath, answersPath] = process.argv.slice(2);
if (!bankPath || !answersPath) throw new Error("원본 두 파일의 경로가 필요합니다.");
/** copy.ts는 앱 별칭(@/)을 불러 여기서 열 수 없다 — 한국어 문구만 글에서 읽는다. */
const copy = fs.readFileSync("src/lib/copy.ts", "utf8");
const topicId = new Map(TOPICS.map((topic) => [copy.match(new RegExp(`\\b${TOPIC_NAME[topic.id]}: "([^"]*[가-힣][^"]*)"`))?.[1] ?? "", topic.id]));
/** 원본의 주제 이름이 설문 문구와 다른 것. */
const ALSO: Record<string, string> = { "집": "home", "쇼핑": "shopping", "공연 보기": "shows", "걷기·조깅": "walking", "음악 듣기": "music", "독서": "reading", "요리": "cooking", "집에서 보내는 휴가": "staycation", "국내 여행": "domestic", "해외여행": "abroad", "지형과 자연": "nature" };
/** 롤플레이 상황은 주제가 아니라 상황 이름이라 붙이지 않는다. */
const PLAYS = new Set(["은행 계좌", "카페 단체 주문", "친척 집 봐주기", "여행 상품", "헬스장 등록", "물건 구매", "호텔 예약", "친구 기기 빌리기", "식당 예약", "공연 표", "병원 예약", "차 빌리기"]);
const topicOf = (name: string): string | undefined => {
  if (name === "-" || PLAYS.has(name)) return undefined;
  const id = topicId.get(name) ?? ALSO[name];
  if (!id) throw new Error(`모르는 주제: ${name}`);
  return id;
};
const KIND: Record<string, DrillKind> = { D: "describe", R: "routine", C: "compare", P: "past", I: "issue" };
const ALL: DrillKind[] = ["describe", "routine", "compare", "past", "ask", "solve", "issue"];
const kindsOf = (codes: string[]): DrillKind[] => [
  ...new Set(codes.flatMap((code): DrillKind[] => (code === "*" ? ALL : code === "RA" ? ["ask"] : code === "RF" ? ["solve"] : code === "RP" ? ["past"] : [KIND[code[0]!]!]))),
];
const step = (name: string): number => {
  const at = STEPS.findIndex((one) => one.ko === name);
  if (at < 0) throw new Error(`모르는 기능: ${name}`);
  return at;
};
const slot = (line: string, parts: string[]): string => parts.reduce((text, part) => {
  const at = text.indexOf(part);
  if (at < 0) throw new Error(`바꿀 자리가 없음: ${part} — ${line}`);
  return `${text.slice(0, at)}{${part}}${text.slice(at + part.length)}`;
}, line);

/* eslint-disable @typescript-eslint/no-explicit-any -- 원본은 한국어 칸 이름의 자료 파일 */
const bank: any = JSON.parse(fs.readFileSync(bankPath, "utf8"));
const answers: any = JSON.parse(fs.readFileSync(answersPath, "utf8"));
const frames: Frame[] = bank.frames.map((row: any) => {
  const topic = topicOf(row["주제"]);
  return { id: row["번호"], step: step(row["기능"]), level: ["기초", "실전", "도전"].indexOf(row["난이도"]), kinds: kindsOf(row["방식"]), ...(topic ? { topic } : {}), en: row["영어"], ko: row["한국어"] };
});
const models: Model[] = answers["질문"].map((row: any) => ({
  id: `${row["주제id"]}:${row["각도"]}`,
  kind: KIND[row["각도"][0]]!,
  topic: row["주제id"],
  question: row["질문"],
  asks: row["바꾸기 질문"],
  answers: row["답"].map((answer: any) => ({
    grade: answer["목표 등급"],
    lines: answer["문장"].map((line: any) => ({ p: line["문단"], step: step(line["기능"]), en: slot(line["영어"], line["바꿀 자리"]) })),
    frames: answer["틀"].map((frame: any) => ({ en: frame["영어"], ko: frame["한국어"] })),
    words: answer["핵심 표현"].map((word: any) => ({ en: word["영어"], ko: word["한국어"] })),
  })),
}));
const study: Study = { frames, models };
fs.writeFileSync("src/lib/exam/opic/study.json", `{"frames":[\n${frames.map((one) => JSON.stringify(one)).join(",\n")}\n],\n"models":[\n${models.map((one) => JSON.stringify(one)).join(",\n")}\n]}\n`);
console.log(`문장 틀 ${frames.length} · 모범답안 ${study.models.reduce((sum, one) => sum + one.answers.length, 0)}`);
