import { NextRequest } from "next/server";
import { countWords, isAnswered, measure, type Heard } from "@/lib/exam/opic/analysis";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";
import { meterRequest } from "@/lib/server/meterRequest";
import { getOpenAIClient } from "@/lib/server/openai";
import { signHeard, takeOpicAnswer } from "@/lib/server/opicAccess";
import { opicAllowed } from "@/lib/server/opicLimit";
import { resolveRequestEntitlement } from "@/lib/server/premiumRequest";
import { transcribeOnce } from "@/lib/server/secondListen";
import { openaiTurnTranscribeModel } from "@/lib/server/speechModels";
import { externalSttReady, scribeTimed } from "@/lib/server/sttProviders";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * 오픽 답 하나(1~4분) 받아쓰기. 통화 한 마디용 roleplay/listen과 달리 긴 소리를 기다리고 낱말 시각으로 길이·멈춤을 잰다.
 * 녹음도 글도 서버에 남기지 않는다 — 녹음은 이 폰에만(lib/exam/opic/store.ts).
 */
/** 요청 본문 한도 4.5MB 안(base64로 3분의 1 늘어남). 32kbps 4분은 약 1MB. */
const MAX_BYTES = 3_200_000;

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
  const bytes = Buffer.from(typeof body.audioBase64 === "string" ? body.audioBase64 : "", "base64");
  if (bytes.byteLength < 1000) return jsonWithCors(request, { error: "NO_AUDIO" }, { status: 400 });
  if (bytes.byteLength > MAX_BYTES) return jsonWithCors(request, { error: "TOO_LONG" }, { status: 413 });
  if (!(await opicAllowed(request, "opicListen"))) return jsonWithCors(request, { error: "OPIC_LIMIT" }, { status: 429 });
  // 말한 답 하나가 몫 하나 — 요금의 한 달 몫이나 광고로 받은 몫에서 쓰고, 분석할 말이 없으면 돌려준다.
  const who = await resolveRequestEntitlement(request);
  const giveBack = await takeOpicAnswer(who);
  if (!giveBack) return jsonWithCors(request, { error: "OPIC_PAID" }, { status: 402 });
  const answer = async (heard: Heard) => {
    if (!isAnswered(heard)) await giveBack();
    const ticket = signHeard(who.userId, heard.text);
    return jsonWithCors(request, ticket ? { ...heard, ticket } : heard);
  };
  await meterRequest(request, "opicListen");

  const mimeType = typeof body.mimeType === "string" && /^audio\//.test(body.mimeType) ? body.mimeType : "audio/webm";
  const filename = mimeType.includes("mp4") ? "answer.mp4" : "answer.webm";
  const recorded = typeof body.seconds === "number" && Number.isFinite(body.seconds) ? Math.max(0, Math.round(body.seconds)) : 0;

  if (externalSttReady("scribe_v2")) {
    try {
      const { tokens, text } = await scribeTimed({ bytes, mimeType, filename, language: "en", verbatim: true });
      const heard: Heard = { text: text.replace(/\s+/g, " "), ...measure(tokens.filter((token) => token.kind === "word")) };
      return await answer(heard);
    } catch (error) {
      console.error("[exam/opic/listen] scribe", error);
    }
  }
  try {
    const text = (await transcribeOnce(client, openaiTurnTranscribeModel(), { bytes, mimeType, filename, languages: ["en"] })).replace(/\s+/g, " ").trim();
    const heard: Heard = { text, seconds: recorded, words: countWords(text), pauses: null, unsure: [] };
    return await answer(heard);
  } catch (error) {
    console.error("[exam/opic/listen]", error);
    await giveBack();
    return jsonWithCors(request, { error: "STT_FAILED" }, { status: 502 });
  }
}
