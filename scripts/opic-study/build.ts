#!/usr/bin/env node
/**
 * 오픽 스크립트 공부 자료(src/lib/exam/opic/study.json)를 만든다 — 문장 모음과 모범답안에서 앱이 쓰는 칸만.
 *
 *   node --experimental-strip-types scripts/opic-study/build.ts <해석.json> <문장 모음.json> <모범답안.json> [<문장 모음.json> <모범답안.json> …]
 *
 * 원본은 프로젝트 파일 opic-sentence-bank · opic-model-answers · opic-book-data(책에서 뽑은 소재·구성으로 새로 쓴 것) · opic-script-lines(이슈 답과 모든 줄의 해석 ko.json — "<문항id> <등급>" → 줄 순서대로)에 있다(저장소에는 결과만). 바꿔 끼울 자리는 {가/나/다}, 모범답안은 {원래 말}.
 * 파일을 통째로 새로 쓴다. 돌린 뒤에는 add.ts로 원고(answers/)를 다시 넣는다.
 */
import fs from "node:fs";
import { TOPICS, type Angle } from "../../src/lib/exam/opic/bank.ts";
import { drillKindOf, drillPool, type DrillKind } from "../../src/lib/exam/opic/drill.ts";
import type { Weights } from "../../src/lib/exam/opic/mock.ts";
import weights from "../../src/lib/exam/opic/weights.json" with { type: "json" };
import { STEPS, type Frame, type Model, type Study } from "../../src/lib/exam/opic/study.ts";
import { TOPIC_NAME } from "../../src/lib/exam/opic/survey.ts";

const [koPath, ...paths] = process.argv.slice(2);
if (!koPath || !paths.length || paths.length % 2) throw new Error("원본은 두 파일씩 짝으로 적습니다.");
/** copy.ts는 앱 별칭(@/)을 불러 여기서 열 수 없다 — 한국어 문구만 글에서 읽는다. */
const copy = fs.readFileSync("src/lib/copy.ts", "utf8");
const topicId = new Map(TOPICS.map((topic) => [copy.match(new RegExp(`\\b${TOPIC_NAME[topic.id]}: "([^"]*[가-힣][^"]*)"`))?.[1] ?? "", topic.id]));
/** 원본의 주제 이름이 설문 문구와 다른 것. */
const ALSO: Record<string, string> = { "카페 가기": "cafes", "TV 보기": "tv", "운동 경기 보기": "sportsgames", "악기 연주": "instrument", "걷기나 조깅": "walking", "하이킹이나 등산": "hiking", "헬스장 가기": "fitness", "자전거 타기": "cycling", "집": "home", "쇼핑": "shopping", "공연 보기": "shows", "걷기·조깅": "walking", "음악 듣기": "music", "독서": "reading", "요리": "cooking", "집에서 보내는 휴가": "staycation", "국내 여행": "domestic", "해외여행": "abroad", "지형과 자연": "nature", "가족·친구": "family", "동네와 이웃": "neighborhood" };
/** 롤플레이 상황은 주제가 아니라 상황 이름이라 붙이지 않는다. */
const PLAYS = new Set(["은행 계좌", "카페 단체 주문", "친척 집 봐주기", "여행 상품", "헬스장 등록", "물건 구매", "호텔 예약", "친구 기기 빌리기", "식당 예약", "공연 표", "병원 예약", "차 빌리기", "친구와의 약속"]);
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
const files: any[] = paths.map((path) => JSON.parse(fs.readFileSync(path, "utf8")));
const frames: Frame[] = files.filter((_, at) => at % 2 === 0).flatMap((bank) => bank.frames).map((row: any) => {
  const topic = topicOf(row["주제"]);
  return { id: row["번호"], step: step(row["기능"]), level: ["기초", "실전", "도전"].indexOf(row["난이도"]), kinds: kindsOf(row["방식"]), ...(topic ? { topic } : {}), en: row["영어"], ko: row["한국어"] };
});
/** 문항 — 주제 질문은 은행의 문장 그대로, 롤플레이는 상황까지 붙은 말. */
const pool = new Map(drillPool({ mode: "only", kinds: [], topics: [], count: 1 }, 4, weights as Weights).map((item) => [item.question.id, item.question.text]));
const questionOf = (id: string): string => {
  const [topic, angle] = id.split(":");
  const text = TOPICS.find((one) => one.id === topic)?.full[angle as Angle] ?? pool.get(id);
  if (!text) throw new Error(`모르는 문항: ${id}`);
  return text;
};
const koLines = JSON.parse(fs.readFileSync(koPath, "utf8")) as Record<string, string[]>;
const models: Model[] = files.filter((_, at) => at % 2 === 1).flatMap((answers) => answers["질문"]).map((row: any) => ({ id: row["문항id"] ?? `${row["주제id"]}:${row["각도"]}`, row })).map(({ id, row }) => ({
  id,
  kind: drillKindOf(id)!,
  topic: row["주제id"],
  question: questionOf(id),
  asks: row["바꾸기 질문"],
  answers: row["답"].map((answer: any) => ({
    grade: answer["목표 등급"],
    lines: answer["문장"].map((line: any, at: number) => {
      const lines = koLines[`${id} ${answer["목표 등급"]}`];
      if (lines?.length !== answer["문장"].length) throw new Error(`해석 줄 수가 다름: ${id} ${answer["목표 등급"]}`);
      return { p: line["문단"], step: step(line["기능"]), en: slot(line["영어"], line["바꿀 자리"]), ko: lines[at] };
    }),
    frames: answer["틀"].map((frame: any) => ({ en: frame["영어"], ko: frame["한국어"] })),
    words: answer["핵심 표현"].map((word: any) => ({ en: word["영어"], ko: word["한국어"] })),
  })),
}));
const study: Study = { frames, models };
fs.writeFileSync("src/lib/exam/opic/study.json", `{"frames":[\n${frames.map((one) => JSON.stringify(one)).join(",\n")}\n],\n"models":[\n${models.map((one) => JSON.stringify(one)).join(",\n")}\n]}\n`);
console.log(`문장 틀 ${frames.length} · 모범답안 ${study.models.reduce((sum, one) => sum + one.answers.length, 0)}`);
