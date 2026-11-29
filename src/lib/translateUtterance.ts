import { apiUrl } from "@/lib/apiBase";
import type { TranslationSourceType } from "@/lib/naturalTranslation";
import { glossUsable, targetSpans } from "@/lib/utteranceGloss";

/** Same spoken-translation path as chat `/api/translate`. */
export async function translateUtterance(input: {
  text: string;
  locale: string;
  interfaceLanguage?: string;
  targetLanguage?: string;
  sourceType?: TranslationSourceType;
  context?: string[];
  /** A video subtitle line: lets the server reuse a kept translation. */
  videoId?: string;
}): Promise<string | null> {
  const text = input.text.replace(/\s+/g, " ").trim();
  if (!text) return null;
  const interfaceLanguage = input.interfaceLanguage ?? input.locale;
  const targetLanguage = input.targetLanguage ?? "en";
  if (interfaceLanguage === targetLanguage) return null;

  const ask = async (piece: string): Promise<string | null> => {
    const response = await fetch(apiUrl("/api/translate"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: piece,
        locale: input.locale,
        interfaceLanguage,
        targetLanguage,
        ...(input.sourceType ? { sourceType: input.sourceType } : {}),
        ...(input.context?.length ? { context: input.context } : {}),
        ...(input.videoId ? { videoId: input.videoId } : {}),
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) throw new Error("translate failed");
    const data = (await response.json()) as { translated?: string };
    const translated = data.translated?.trim() || "";
    if (!translated) throw new Error("empty translation");
    return glossUsable(piece, translated, targetLanguage, interfaceLanguage) ? translated : null;
  };

  // 앱 언어가 앞에 붙은 학습 언어 줄("제 말 들렸어요? Are you going to the gym?")은 통째로 보내면 원문이 돌아온다.
  // 학습 언어 구간만 옮기고 앱 언어는 그대로 둔다.
  const spans = targetSpans(text, targetLanguage, interfaceLanguage);
  const whole = spans.length === 1 && text.slice(spans[0]!.start, spans[0]!.end).trim() === text;
  if (spans.length && !whole) {
    let out = "";
    let cursor = 0;
    for (const span of spans) {
      out += text.slice(cursor, span.start);
      const piece = text.slice(span.start, span.end).trim();
      const got = piece ? await ask(piece) : "";
      if (!got) return null;
      out += got;
      cursor = span.end;
    }
    out += text.slice(cursor);
    const joined = out.replace(/[ \t]{2,}/g, " ").trim();
    return glossUsable(text, joined, targetLanguage, interfaceLanguage) ? joined : null;
  }

  return ask(text);
}
