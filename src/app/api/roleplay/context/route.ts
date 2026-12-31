import { completeChat } from "@/lib/server/llm";
import { readOpening, readTags } from "@/lib/roleplay/talkTags";
import { NextRequest } from "next/server";
import { findScenario } from "@/lib/roleplay/catalog";
import { readSpokenLines } from "@/lib/roleplay/director";
import { castBrief, castWriting, readCast } from "@/lib/roleplay/cast";
import { castAllowed } from "@/lib/server/castCheck";
import { MAX_CONTEXT_CHARS, contextPrompt, parseMemory } from "@/lib/roleplay/memory";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";
import { meterRequest } from "@/lib/server/meterRequest";
import { getOpenAIClient } from "@/lib/server/openai";
import { chatPartnerForLanguage, serverTutorGender, type TutorGender } from "@/lib/chatPartner";
import { interfaceLanguagePromptLabel, isLearningLanguageCode, learningLanguageName } from "@/lib/learningLanguages";
import { tutorPersona } from "@/lib/tutorPersona";
import { writtenIn } from "@/lib/server/stageCopy";

export const dynamic = "force-dynamic";

/** 튜터 요약을 쓸 목소리: 앱 언어 이름·학습 언어 이름·튜터 이름·말투(lib/tutorPersona.ts). */
function summaryVoice(target: string, locale: string, gender: TutorGender) {
  const persona = tutorPersona(target, gender);
  return {
    language: interfaceLanguagePromptLabel(locale),
    target: learningLanguageName(target),
    name: chatPartnerForLanguage(target, gender).givenName,
    manner: persona ? `${persona.personality}; ${persona.talk}` : "warm and plain",
  };
}

export async function OPTIONS(request: NextRequest) {
  return corsPreflightResponse(request);
}

/**
 * Fold lines that have left the tutor's verbatim view into its notes.
 *
 * Called beside the conversation, never on a turn's critical path, so the
 * app's everyday model is enough: this is summarising, not judgement, and
 * nobody is waiting on it.
 */
export async function POST(request: NextRequest) {
  const client = getOpenAIClient();
  if (!client) {
    return jsonWithCors(request, { error: "MISSING_OPENAI_KEY" }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonWithCors(request, { error: "Invalid JSON" }, { status: 400 });
  }

  const scenario = findScenario(typeof body.scenarioId === "string" ? body.scenarioId : "");
  if (!scenario) {
    return jsonWithCors(request, { error: "unknown scenario" }, { status: 400 });
  }
  const lines = readSpokenLines(body.lines);
  if (lines.length === 0) {
    return jsonWithCors(request, { error: "lines required" }, { status: 400 });
  }

  // 만든 튜터와의 통화면 그 사람으로 적고, 끝에는 메모 대신 이어서 통화할 때 쓸 줄거리와 첫마디를 받는다.
  const cast = scenario.openEnded ? readCast(body.cast) : null;
  if (cast && !(await castAllowed(castWriting(cast)))) return jsonWithCors(request, { error: "CAST_REFUSED" }, { status: 422 });
  const over = body.final === true && typeof body.locale === "string" && isLearningLanguageCode(body.locale) ? body.locale : null;
  const recall = cast && over ? { language: interfaceLanguagePromptLabel(over), target: learningLanguageName(scenario.language) } : null;

  // 통화가 끝난 접기(final)면 튜터 요약도 — 앱 언어로, 고른 튜터의 이름·말투로(2026-11-06).
  const summary =
    over && !cast
      ? summaryVoice(scenario.language, over, serverTutorGender(scenario.language, body.tutorGender))
      : null;

  // 끝난 접기면 그 통화 처음 줄도(내 줄 문법·튜터 질문 종류 표시, talkTags.ts — 2026-11-07 밤).
  const opening = summary ? readOpening(body.opening) : [];

  await meterRequest(request, "roleplayContext");

  const locale = typeof body.locale === "string" ? body.locale : "";
  const ask = (strict: boolean) =>
    completeChat(client, "roleplayContext", {
      messages: [
        {
          role: "system",
          content: contextPrompt({
            tutorRole: cast ? "other person" : scenario.tutorRole,
            setting: cast ? castBrief(cast, { target: learningLanguageName(scenario.language), native: "" }) : scenario.setting,
            previous:
              typeof body.previous === "string" ? body.previous.slice(0, MAX_CONTEXT_CHARS) : "",
            lines,
            today: typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : new Date().toISOString().slice(0, 10),
            ...(summary ? { summary } : {}),
            ...(recall ? { recall } : {}),
            ...(opening.length ? { opening: { language: scenario.language, lines: opening } } : {}),
          }),
        },
        ...(strict && summary ? [{ role: "system" as const, content: `The last "summary" was in the wrong language. Write "summary" in ${summary.language}, quoting ${summary.target} only where needed.` }] : []),
      ],
      response_format: { type: "json_object" },
      max_tokens: recall ? 700 : summary ? (opening.length ? 1200 : 800) : 500, // Claude 여유(2026-10-22). 노트와 사실 목록(+ 끝이면 튜터 요약).
    });

  try {
    let completion = await ask(false);
    // 튜터 메모가 앱 언어가 아니면 한 번 더 — 노트가 영어라 메모도 영어로 쓴 일(운영 2026-11-28 한국어 앱·영어 통화).
    const first = summary ? parseMemory(completion.choices[0]?.message?.content ?? "") : null;
    if (summary && first?.summary && !writtenIn(locale, first.summary)) {
      await meterRequest(request, "roleplayContext");
      // 다시 쓰기가 실패해도 첫 답의 노트·사실은 살린다(메모만 빠짐) — 변경 감시 리뷰 2026-11-28.
      completion = await ask(true).catch(() => completion);
    }
    const folded = parseMemory(completion.choices[0]?.message?.content ?? "");
    if (!folded) {
      return jsonWithCors(request, { error: "NO_CONTEXT" }, { status: 502 });
    }
    const tags = opening.length ? readTags(scenario.language, opening, { uses: folded.uses, asks: folded.asks }) : null;
    return jsonWithCors(request, { notes: folded.notes, facts: folded.facts, ...(recall && folded.summary ? { summary: folded.summary, ...(folded.opener ? { opener: folded.opener } : {}) } : {}), ...(summary && folded.summary && writtenIn(locale, folded.summary) ? { summary: folded.summary } : {}), ...(summary && folded.topics?.length ? { topics: folded.topics } : {}), ...(tags ? { uses: tags.uses, asks: tags.asks } : {}) });
  } catch (error) {
    console.error("[roleplay/context]", error);
    return jsonWithCors(request, { error: "CONTEXT_FAILED" }, { status: 502 });
  }
}
