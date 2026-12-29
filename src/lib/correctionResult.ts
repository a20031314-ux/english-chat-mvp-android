import { alignCorrectionToGrammar, substantiveNorm } from "@/lib/correctionNorm";
import type { Locale } from "@/lib/copy";
import { apiUrl } from "@/lib/apiBase";
import { entitlementHeaders } from "@/lib/billing/billingService";

/**
 * 내가 쓴 줄의 교정 결과 — AI 채팅(ChatWindow)과 회화 탭의 문장 고치기(lib/sentenceFix.ts)가 같이 쓴다.
 * 서버(/api/chat)의 교정을 화면 모양으로 다듬고, 위험한 교정은 확인 모델에 한 번 더 묻는다(/api/chat/verify).
 */

export type CorrectionResult = {
  corrected: string;
  natural: string;
  explanation: string;
  hasError: boolean;
  /** 왜 natural이 더 자연스러운지 한 줄(서버 naturalNote, 2026-11-02). */
  naturalNote?: string;
};

/** 서버가 보내는 교정. */
export type CorrectionReply = {
  corrected: string;
  natural: string;
  explanation: string;
  naturalNote?: string;
};

function stripExplanationLabel(text: string) {
  return text.replace(/^(설명|Explanation|Explicaci[oó]n)\s*[:：]\s*/i, "").trim();
}

function isPlaceholderExplanation(text: string) {
  return /일시적인\s*오류/.test(text) || /temporary\s+error/i.test(text);
}

/**
 * Shown when the model found a mistake but wrote no reason for it.
 *
 * Typed by Locale rather than by string, so the next interface language cannot
 * be added without this line being written for it. It was nine of fourteen,
 * and the five without one — Italian, Russian, Arabic, Thai, Hindi — fell
 * through to the Korean sentence.
 */
const FALLBACK_CORRECTION_EXPLANATION: Record<Locale, string> = {
  ko: "이 부분을 이렇게 고치면 더 자연스러워요.",
  en: "This wording is clearer and more natural.",
  es: "Esta forma suena más clara y natural.",
  ja: "こう直すとより自然です。",
  zh: "这样改会更自然。",
  vi: "Cách diễn đạt này tự nhiên hơn.",
  fr: "Cette formulation est plus naturelle.",
  it: "Questa formulazione suona più naturale.",
  pt: "Essa formulação fica mais natural.",
  ru: "Так звучит естественнее.",
  id: "Susunan ini terdengar lebih natural.",
  ar: "هذه الصيغة أكثر طبيعية.",
  th: "สำนวนนี้ฟังดูเป็นธรรมชาติมากกว่า",
  hi: "इस तरह कहना ज़्यादा स्वाभाविक लगता है।",
};

export function normalizeCorrectionResult(
  originalMessage: string,
  correction: CorrectionReply | undefined,
  locale: Locale,
): CorrectionResult {
  const aligned = alignCorrectionToGrammar(
    originalMessage,
    correction?.corrected?.trim() || originalMessage,
    correction?.natural?.trim() || "",
  );
  const rawExplanation = stripExplanationLabel(
    correction?.explanation?.trim() || "",
  );
  const explanation = isPlaceholderExplanation(rawExplanation)
    ? ""
    : rawExplanation;

  return {
    corrected: aligned.corrected,
    natural: aligned.natural,
    explanation:
      aligned.hasError && !explanation
        ? FALLBACK_CORRECTION_EXPLANATION[locale]
        : aligned.hasError
          ? explanation
          : "",
    hasError: aligned.hasError,
    // 맞게 쓴 줄의 더 자연스러운 말(2026-11-02): 서버 한 줄, 없으면 모델이 문체만 바꾸며 쓴 설명.
    naturalNote:
      correction?.naturalNote?.trim() || (!aligned.hasError ? explanation : "") || "",
  };
}

/**
 * 맞게 썼지만 원어민이 더 자연스럽게 말하는 꼴이 있을 때 그 줄(사용자 2026-11-02 "맞는 말을 했지만 더 자연스럽거나 깔끔한 표현").
 * 틀린 줄이면 고친 문장과 다를 때만(고친 문장을 연 뒤 함께 보임).
 */
export function naturalAlternative(original: string, result: CorrectionResult): string | null {
  const n = substantiveNorm(result.natural);
  if (!n || n === substantiveNorm(original) || n === substantiveNorm(result.corrected)) return null;
  return result.natural.trim();
}

/** 확인 모델에 교정을 한 번 더(위험한 줄만 부른다 — 서버도 같은 규칙으로 거른다). 확인을 못 하면 처음 교정 그대로. */
export async function verifyCorrection(input: {
  original: string;
  result: CorrectionResult;
  targetLanguage: string;
  locale: string;
}): Promise<CorrectionResult> {
  const { original, result, targetLanguage, locale } = input;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(apiUrl("/api/chat/verify"), {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...entitlementHeaders() },
      body: JSON.stringify({
        original,
        corrected: result.corrected,
        explanation: result.explanation,
        targetLanguage,
        interfaceLanguage: locale,
        locale,
      }),
    });
    if (!response.ok) return result;
    const data = (await response.json()) as { changed?: boolean; noError?: boolean; corrected?: string; explanation?: string };
    if (data.noError) return { ...result, corrected: original, explanation: "", hasError: false };
    if (data.changed && data.corrected?.trim()) {
      return { ...result, corrected: data.corrected.trim(), explanation: data.explanation?.trim() || result.explanation };
    }
  } catch {
    // 처음 교정 그대로.
  } finally {
    clearTimeout(timer);
  }
  return result;
}
