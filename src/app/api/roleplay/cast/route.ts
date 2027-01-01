import { NextRequest } from "next/server";
import { coerceLanguageCode, interfaceLanguagePromptLabel, isLearningLanguageCode, learningLanguageName } from "@/lib/learningLanguages";
import { castWriting, readCast } from "@/lib/roleplay/cast";
import { readScenes, scenesPrompt } from "@/lib/tutors/scenes";
import { castAllowed } from "@/lib/server/castCheck";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";
import { completeChat } from "@/lib/server/llm";
import { meterRequest } from "@/lib/server/meterRequest";
import { getOpenAIClient } from "@/lib/server/openai";

export const dynamic = "force-dynamic";

export async function OPTIONS(request: NextRequest) {
  return corsPreflightResponse(request);
}

/**
 * 만든 튜터 — 적은 글의 검사(저장할 때)와, 넣어 둔 상황이 없는 상대의 상황 다섯(scenes: true).
 * 아무것도 저장하지 않는다. 받은 상황은 그 폰에만 남는다.
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonWithCors(request, { error: "Invalid JSON" }, { status: 400 });
  }
  const cast = readCast(body.cast);
  if (!cast) return jsonWithCors(request, { error: "cast required" }, { status: 400 });
  const client = getOpenAIClient();
  if (!client) return jsonWithCors(request, { error: "MISSING_OPENAI_KEY" }, { status: 503 });
  if (!(await castAllowed(castWriting(cast)))) return jsonWithCors(request, { error: "CAST_REFUSED" }, { status: 422 });
  if (body.scenes !== true) return jsonWithCors(request, { ok: true });

  const locale = typeof body.locale === "string" && isLearningLanguageCode(body.locale) ? body.locale : "en";
  await meterRequest(request, "roleplayCast");
  try {
    const completion = await completeChat(client, "roleplayContext", {
      messages: [
        {
          role: "system",
          content: scenesPrompt(cast, { target: learningLanguageName(coerceLanguageCode(body.language)), ui: interfaceLanguagePromptLabel(locale) }),
        },
      ],
      response_format: { type: "json_object" },
      max_tokens: 1800,
    });
    const scenes = readScenes(completion.choices[0]?.message?.content ?? "");
    if (!scenes.length) return jsonWithCors(request, { error: "NO_SCENES" }, { status: 502 });
    return jsonWithCors(request, { ok: true, scenes });
  } catch (error) {
    console.error("[roleplay/cast]", error);
    return jsonWithCors(request, { error: "NO_SCENES" }, { status: 502 });
  }
}
