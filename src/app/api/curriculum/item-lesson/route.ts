import { after, NextRequest } from "next/server";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";
import { coerceLanguageCode, INTERFACE_LANGUAGE_LABELS } from "@/lib/learningLanguages";
import { meterRequest } from "@/lib/server/meterRequest";
import { itemLesson, lastLessonRaw, type LessonItem } from "@/lib/server/itemLesson";
import { grammarLessonFor } from "@/lib/server/grammarLesson";
import { grammarCard } from "@/lib/curriculum/grammarBook/en";
import { ladderFor } from "@/lib/curriculum/stages/index";
import { quizSources } from "@/lib/curriculum/quiz";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * GET ?lang=es&ui=ko&key=e|a ver (또는 g|2:1) — Stagebank 표현·문법 칸 수업(설명·주고받기, server/itemLesson.ts).
 * 소재마다 한 번 만들어 모두가 같이 씀 — 처음 부를 때만 모델(frameLesson op와 같은 묶음). 학습자 글은 받지 않는다.
 */
export async function OPTIONS(request: NextRequest) {
  return corsPreflightResponse(request);
}

function itemOf(language: string, key: string): LessonItem | null {
  const ladder = ladderFor(language);
  if (!ladder) return null;
  if (key.startsWith("e|")) {
    const expression = key.slice(2);
    if (!ladder.stages.some((stage) => stage.expressions.includes(expression))) return null;
    const examples = quizSources(language, key).filter((source) => source.who !== "them").slice(0, 3).map((source) => source.text);
    return { key, kind: "expression", name: expression, examples };
  }
  if (key.startsWith("g|")) {
    const [order, index] = key.slice(2).split(":").map(Number);
    const grammar = ladder.stages.find((stage) => stage.order === order)?.grammar[index ?? -1];
    if (!grammar) {
      const card = grammarCard(language, key);
      return card ? { key, kind: "grammar", name: card.name.en, examples: [card.example] } : null;
    }
    return { key, kind: "grammar", name: grammar.name.en, examples: grammar.example ? [grammar.example] : [] };
  }
  return null;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const language = coerceLanguageCode(params.get("lang"));
  const uiParam = params.get("ui") ?? "en";
  const ui = INTERFACE_LANGUAGE_LABELS[uiParam] ? uiParam : "en";
  const item = itemOf(language, (params.get("key") ?? "").slice(0, 120));
  if (!item) return jsonWithCors(request, { lesson: null });
  let metered = 0;
  const lesson = await itemLesson(language, item, ui, INTERFACE_LANGUAGE_LABELS[ui] ?? "English", () => {
    metered += 1;
    // 만들기 최대 세 번 + 옮기기 한 번.
    if (metered <= 4) void meterRequest(request, "frameLesson");
  });
  // 문법 칸은 검사한 문법 한 장(server/grammarLesson.ts, 2026-11-03)도 — 없으면 응답 뒤에 만들고 이번엔 예전 설명만.
  const grammar = item.kind === "grammar"
    ? await grammarLessonFor(language, ui, item.key, (job) => after(job), () => void meterRequest(request, "fixedLesson"))
    : null;
  return jsonWithCors(request, { lesson, ...(grammar ? { grammar } : {}), ...(!lesson && request.headers.get("x-lesson-debug") === "1" ? { raw: lastLessonRaw } : {}) });
}
