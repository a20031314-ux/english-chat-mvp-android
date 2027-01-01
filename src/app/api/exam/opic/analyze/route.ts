import { NextRequest } from "next/server";
import {
  againPrompt,
  answerPrompt,
  countWords,
  isAnswered,
  parseAgain,
  parseAnswer,
  parseReport,
  questionTask,
  reportPrompt,
} from "@/lib/exam/opic/analysis";
import { askedParts } from "@/lib/exam/opic/asked";
import type { Kind } from "@/lib/exam/opic/question";
import { examine } from "@/lib/exam/opic/rules";
import { VERDICT_PROMPT, parseVerdict } from "@/lib/exam/opic/verdict";
import { coerceLanguageCode, interfaceLanguagePromptLabel } from "@/lib/learningLanguages";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";
import { completeChat } from "@/lib/server/llm";
import { meterRequest, recordTokens } from "@/lib/server/meterRequest";
import { getOpenAIClient } from "@/lib/server/openai";
import { opicAllowed, opicCheckAllowed } from "@/lib/server/opicLimit";
import { takeOpicAnalysis } from "@/lib/server/opicAccess";
import { canOperate } from "@/lib/server/opsStore";
import { resolveRequestEntitlement } from "@/lib/server/premiumRequest";
import { isSimRequest } from "@/lib/server/simData";

export const runtime = "nodejs";
/** 열다섯 문항을 함께 보는 report가 가장 길다. */
export const maxDuration = 300;

/**
 * 오픽 답안 분석(lib/exam/opic/analysis.ts) — part: answer(답 하나) · report(한 시험의 답 모두) · again(같은 질문에 다시 말한 답).
 * 받은 답은 이 호출에만 쓰고 서버에 남기지 않는다.
 */
const KINDS: readonly Kind[] = ["describe", "past", "compare", "solve", "intro", "routine", "ask", "issue"];
/** 모의고사 한 번의 문항 수. */
const MAX_ITEMS = 15;
const MAX_ANSWER = 5000;

type Item = { kind: Kind; question: string; answer: string; unsure: string[]; seconds: number; pauses: number | null; words: number };

function readItem(raw: unknown): Item | null {
  const row = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const question = typeof row.question === "string" ? row.question.trim().slice(0, 700) : "";
  if (!question || !KINDS.includes(row.kind as Kind)) return null;
  const answer = typeof row.answer === "string" ? row.answer.replace(/\s+/g, " ").trim().slice(0, MAX_ANSWER) : "";
  const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.round(value)) : null);
  return {
    kind: row.kind as Kind,
    question,
    answer,
    unsure: (Array.isArray(row.unsure) ? row.unsure : []).filter((word): word is string => typeof word === "string").map((word) => word.slice(0, 40)).slice(0, 40),
    seconds: number(row.seconds) ?? 0,
    pauses: number(row.pauses),
    words: countWords(answer),
  };
}

const forModel = (item: Item) => ({
  task: questionTask(item.kind),
  question: item.question,
  answer: item.answer,
  seconds: item.seconds,
  words: item.words,
  ...(item.pauses === null ? {} : { long_pauses: item.pauses }),
  ...(item.unsure.length ? { unsure: item.unsure } : {}),
});

export async function OPTIONS(request: NextRequest) {
  return corsPreflightResponse(request);
}

export async function POST(request: NextRequest) {
  const client = getOpenAIClient();
  if (!client) return jsonWithCors(request, { error: "MISSING_OPENAI_KEY" }, { status: 503 });
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonWithCors(request, { error: "Invalid JSON" }, { status: 400 });
  }
  const raw: unknown[] = (Array.isArray(body.items) ? body.items : []).slice(0, MAX_ITEMS);
  const items = raw.map(readItem);
  if (!items.length || items.some((item) => !item)) return jsonWithCors(request, { error: "BAD_ITEMS" }, { status: 400 });
  const list = items as Item[];
  const ui = interfaceLanguagePromptLabel(coerceLanguageCode(body.nativeLanguage));
  let giveBack: (() => Promise<void>) | null = null;
  const limited = async () => {
    await giveBack?.();
    return jsonWithCors(request, { error: "OPIC_LIMIT" }, { status: 429 });
  };
  const failed = async () => {
    await giveBack?.();
    return jsonWithCors(request, { error: "ANALYSIS_FAILED" }, { status: 502 });
  };
  const part = body.part === "answer" || body.part === "report" || body.part === "again" ? body.part : null;
  if (!part) return jsonWithCors(request, { error: "BAD_PART" }, { status: 400 });

  // 분석은 유료에만(몫은 받아쓸 때 이미 썼다). 채점 비교 점검만, 운영자 키가 있어야 요금 없이 부른다.
  const who = await resolveRequestEntitlement(request);
  // 등급(report)은 모의고사에만 있어, 모의고사 분석을 빼기 전부터 구독 중인 사람만.
  if (who.terms.monthlyOpicAnswers === 0 || (part === "report" && !who.keepsMock)) {
    const allowed = part !== "again" && isSimRequest(request) && canOperate(request.headers.get("x-ops-key")) && (await opicCheckAllowed(part));
    if (!allowed) return jsonWithCors(request, { error: "OPIC_PAID" }, { status: 402 });
  } else {
    giveBack = await takeOpicAnalysis(part, who);
    if (!giveBack) return limited();
  }

  try {
    if (body.part === "answer") {
      if (!(await opicAllowed(request, "opicAnswer"))) return limited();
      await meterRequest(request, "opicAnswer");
      const item = list[0]!;
      // 규칙 채점(rules.ts)이 모르는 것도 함께 묻기 — 지금은 견주는 스크립트(scripts/opic-score.mjs)만 켠다.
      const asked = body.checks === true && isAnswered(item) ? askedParts(item.question) : null;
      const slips = asked ? examine({ id: "", kind: item.kind, text: item.question }, { ...item, text: item.answer }).slips : [];
      const completion = await completeChat(client, "opicAnswer", {
        messages: [
          { role: "system", content: asked ? `${answerPrompt(ui)}\n\n${VERDICT_PROMPT}` : answerPrompt(ui) },
          { role: "user", content: JSON.stringify({ ...forModel(item), ...(asked ? { asked, maybe_slips: slips } : {}) }) },
        ],
        response_format: { type: "json_object" },
        max_tokens: 3000,
      });
      void recordTokens("opicAnswer", completion.usage);
      const said = completion.choices[0]?.message?.content ?? "";
      const notes = parseAnswer(said, { text: item.answer, unsure: item.unsure });
      if (!notes) return failed();
      return jsonWithCors(request, asked ? { ...notes, verdict: parseVerdict(said, asked.length, slips.length) } : notes);
    }
    if (body.part === "report") {
      if (!(await opicAllowed(request, "opicReport"))) return limited();
      await meterRequest(request, "opicReport");
      const easy = body.easy === true;
      const completion = await completeChat(client, "opicReport", {
        messages: [
          { role: "system", content: reportPrompt(list.length) },
          { role: "user", content: JSON.stringify({ easy, answers: list.map((item, index) => ({ n: index + 1, ...forModel(item) })) }) },
        ],
        response_format: { type: "json_object" },
        max_tokens: 600 + 80 * list.length,
      });
      void recordTokens("opicReport", completion.usage);
      const report = parseReport(completion.choices[0]?.message?.content ?? "", list.map(isAnswered), easy);
      return report ? jsonWithCors(request, report) : failed();
    }
    if (body.part === "again" && list.length === 2) {
      if (!(await opicAllowed(request, "opicAgain"))) return limited();
      await meterRequest(request, "opicAgain");
      const [first, second] = list as [Item, Item];
      const completion = await completeChat(client, "opicReport", {
        messages: [
          { role: "system", content: againPrompt(ui) },
          { role: "user", content: JSON.stringify({ task: questionTask(first.kind), question: first.question, first: forModel(first), second: forModel(second) }) },
        ],
        response_format: { type: "json_object" },
        max_tokens: 900,
      });
      void recordTokens("opicAgain", completion.usage);
      const notes = parseAgain(completion.choices[0]?.message?.content ?? "");
      return notes ? jsonWithCors(request, notes) : failed();
    }
    return jsonWithCors(request, { error: "BAD_PART" }, { status: 400 });
  } catch (error) {
    console.error("[exam/opic/analyze]", error);
    return failed();
  }
}
