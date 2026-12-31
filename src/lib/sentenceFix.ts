import { apiUrl } from "@/lib/apiBase";
import { entitlementHeaders } from "@/lib/billing/billingService";
import type { Locale } from "@/lib/copy";
import { correctionRisk } from "@/lib/correctionRisk";
import { naturalAlternative, normalizeCorrectionResult, verifyCorrection, type CorrectionReply } from "@/lib/correctionResult";
import { rememberHowToSay } from "@/lib/curriculum/gaps";
import { noteLedger } from "@/lib/curriculum/logLedger";
import { missingKeys } from "@/lib/curriculum/wordUse";
import { writtenInLearningLanguage } from "@/lib/inputLanguage";
import { refreshLedgerSoon } from "@/lib/learner/ledgerClient";
import { noteChatLine } from "@/lib/roleplay/chatGrowth";
import { howToSay, RoomApiError } from "@/lib/rooms/client";
import type { FixedLine } from "@/lib/fixedLines";

/**
 * 회화 탭 문장 고치기 — AI 채팅의 교정과 표현 보기를 대화 없이.
 * 학습 언어로 쓴 줄은 /api/chat fixOnly(교정만, 채팅 한 통으로 셈), 편한 말로 쓴 줄은 표현 보기(howToSay, AI 도움).
 */
export class FixLimitError extends Error {
  constructor(readonly kind: "daily" | "help") {
    super(kind);
  }
}

export async function fixLine(input: { text: string; targetLanguage: string; locale: Locale }): Promise<FixedLine> {
  const { text, targetLanguage, locale } = input;
  const base = { id: `${Date.now()}`, text };

  if (!writtenInLearningLanguage(text, targetLanguage, locale)) {
    const card = await howToSay({ message: text, recent: [], locale, targetLanguage }).catch((error) => {
      throw error instanceof RoomApiError && error.status === 429 ? new FixLimitError("help") : error;
    });
    if (!card) throw new Error("empty card");
    rememberHowToSay(targetLanguage, { expression: card.expression, example: card.example, mine: text });
    noteLedger(targetLanguage, missingKeys(targetLanguage, card.expression).map((k) => ({ k, src: "chat" as const, r: "miss" as const })));
    return { ...base, kind: "say", better: card.expression };
  }

  const response = await fetch(apiUrl("/api/chat"), {
    method: "POST",
    headers: { "Content-Type": "application/json", ...entitlementHeaders() },
    body: JSON.stringify({ message: text, mode: "chat", fixOnly: true, locale, interfaceLanguage: locale, targetLanguage }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    if (response.status === 403 && body.error === "DAILY_LIMIT_REACHED") throw new FixLimitError("daily");
    throw new Error(`fix ${response.status}`);
  }
  const data = (await response.json()) as { correction?: CorrectionReply };
  if (!data.correction) throw new Error("empty correction");
  let result = normalizeCorrectionResult(text, data.correction, locale);
  if (result.hasError && correctionRisk({ original: text, corrected: result.corrected, target: targetLanguage, explanation: result.explanation }).risky) {
    result = await verifyCorrection({ original: text, result, targetLanguage, locale });
  }
  noteChatLine(targetLanguage, text, result.hasError ? result.corrected : "");
  refreshLedgerSoon(targetLanguage);
  const natural = naturalAlternative(text, result);
  return {
    ...base,
    kind: result.hasError ? "fixed" : "clean",
    better: result.hasError ? result.corrected : text,
    ...(result.hasError && result.explanation ? { note: result.explanation } : {}),
    ...(natural ? { natural, ...(result.naturalNote ? { naturalNote: result.naturalNote } : {}) } : {}),
  };
}
