import { EXPLAIN_TONE } from "@/lib/explainTone";
import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";
import { coerceLanguageCode, INTERFACE_LANGUAGE_LABELS } from "@/lib/learningLanguages";
import { completeChat } from "@/lib/server/llm";
import { kvGetJson, kvSetJson } from "@/lib/server/kv";
import { meterRequest, simDetail } from "@/lib/server/meterRequest";
import { getOpenAIClient } from "@/lib/server/openai";
import { parseBlankNote, type BlankNote } from "@/lib/curriculum/blankNote";

export const dynamic = "force-dynamic";

/**
 * POST { language, ui, kind, sentence, answer, meaning?, context?, mine? } → { why, alts }
 *
 * 쓰는 문제(빈칸·틀린 곳 고치기·대화 채우기)를 답한 뒤, 정해 둔 답이 맞는 이유 한 줄(앱 언어)과
 * 그 자리에 같이 맞는 다른 답 둘까지(학습 언어). 학습자가 친 글은 보내지 않는다.
 * 문제마다 한 번 만들어 모두가 같이 씀(quizblank:v1, 180일). 학습자 자신의 줄(mine)·앞 대화(context)는 저장하지 않는다.
 * 기능은 vocab(Haiku) — 단가는 op quizBlankNote.
 */
const TTL = 180 * 24 * 60 * 60;

const UI_SCRIPT: Record<string, RegExp> = {
  ar: /\p{Script=Arabic}/u,
  ja: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u,
  ko: /\p{Script=Hangul}/u,
  zh: /\p{Script=Han}/u,
  th: /\p{Script=Thai}/u,
  hi: /\p{Script=Devanagari}/u,
  ru: /\p{Script=Cyrillic}/u,
};

export async function OPTIONS(request: NextRequest) {
  return corsPreflightResponse(request);
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
  const language = coerceLanguageCode(typeof body.language === "string" ? body.language : "");
  const ui = coerceLanguageCode(typeof body.ui === "string" ? body.ui : "") || "en";
  const kind = body.kind === "fix" ? "fix" : "blank";
  const sentence = text(body.sentence, 240);
  const answer = text(body.answer, 120);
  const meaning = text(body.meaning, 200);
  const context = text(body.context, 300);
  const mine = body.mine === true || Boolean(context);
  if (!language || !sentence || !answer) return jsonWithCors(request, { error: "bad input" }, { status: 400 });

  const key = `quizblank:v1:${createHash("sha256").update(JSON.stringify([language, ui, kind, sentence, answer, meaning])).digest("hex").slice(0, 32)}`;
  const cached = mine ? null : await kvGetJson<BlankNote>(key).catch(() => null);
  if (cached && (cached.why || cached.alts?.length)) return jsonWithCors(request, { why: cached.why ?? "", alts: cached.alts ?? [], cached: true });

  const client = getOpenAIClient();
  if (!client) return jsonWithCors(request, { why: "", alts: [] });
  await meterRequest(request, "quizBlankNote");
  const target = INTERFACE_LANGUAGE_LABELS[language] ?? language;
  const native = INTERFACE_LANGUAGE_LABELS[ui] ?? ui;
  const ask = (strict: boolean) => completeChat(client, "vocab", {
    response_format: { type: "json_object" },
    max_tokens: 400,
    messages: [
      {
        role: "system",
        content: `A learner of ${target} has just answered a ${kind === "fix" ? "correction" : "fill-in-the-blank"} by typing. You do not see what they typed. Explain the app's answer, and name other answers a teacher would also accept.
- "why": one short spoken line in ${native} (at most 18 words) saying why the app's answer fits this blank. ${EXPLAIN_TONE} Do not restate the whole sentence. Do not say anyone was wrong.
- "alt_1" and "alt_2": up to two OTHER fillings of the same blank that a teacher would also mark correct. Each is only the blank's words, in ${target}, not the whole sentence. "" when there is no other natural answer. Never repeat the app's answer, a capitalisation of it, or a misspelling.
${meaning ? "A translation was shown, so another answer must be able to say that same thing in this sentence: a contraction, a full form, another accepted script, or an equally correct wording. Not a different meaning." : "No translation was shown, so another answer may be any other natural wording that fits this blank and the conversation."}
"why" is written in ${native}. Quote ${target} words with single quotes only. Reply with JSON only: {"why":"…","alt_1":"…","alt_2":"…"}.`,
      },
      ...(strict ? [{ role: "system" as const, content: `The last "why" was in the wrong language. "why" must be in ${native}.` }] : []),
      {
        role: "user",
        content: `Sentence: ${sentence}\nApp's answer: ${answer}${meaning ? `\nTranslation shown: ${meaning}` : ""}${context ? `\nConversation just before:\n${context}` : ""}\n\nWrite "why" in ${native}.`,
      },
    ],
  }).catch(() => null);

  const read = (reply: string) => {
    try {
      const parsed = JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1)) as unknown;
      const note = parseBlankNote(parsed, answer);
      return { ...note, why: firstSentence(note.why) };
    } catch {
      return { why: "", alts: [] as string[] };
    }
  };
  const first = read((await ask(false))?.choices[0]?.message?.content ?? "");
  const script = UI_SCRIPT[ui];
  const bare = (line: string) => line.replace(/'[^']*'|‘[^’]*’|「[^」]*」|\([^)]*\)/gu, "");
  let note = first;
  if (script && first.why && !script.test(bare(first.why))) {
    await meterRequest(request, "quizBlankNote");
    const again = read((await ask(true))?.choices[0]?.message?.content ?? "");
    if (again.why && script.test(bare(again.why))) note = again;
    else if (!script.test(bare(first.why))) note = { why: "", alts: again.alts.length ? again.alts : first.alts };
  }
  if (!note.why && !note.alts.length) return jsonWithCors(request, { why: "", alts: [], ...simDetail(request, "empty") });
  if (!mine) await kvSetJson(key, note, TTL).catch(() => undefined);
  return jsonWithCors(request, { why: note.why, alts: note.alts });
}

/** 모델이 문장을 늘이면 둘째까지만 — 둘이 합쳐 길면(90자 넘게) 첫 문장만. */
function firstSentence(line: string): string {
  const parts = line.split(/(?<=[.!?؟])\s+|(?<=[。！？])\s*/u).filter(Boolean);
  if (parts.length < 2) return line;
  const two = `${parts[0]} ${parts[1]}`.trim();
  return two.length <= 90 ? two : parts[0]!;
}
