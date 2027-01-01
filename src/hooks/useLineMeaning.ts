"use client";

import { useState } from "react";
import { loadSentenceNote, saveSentenceTranslation } from "@/lib/sentenceNotes";
import { translateUtterance } from "@/lib/translateUtterance";

/** 미리 써 둔 해석이 없는 문장의 뜻 — 달라고 할 때만 받고, 이 폰에 남겨 다음에도 같은 말로 보인다. */
export function useLineMeaning(text: string, language: string, locale: string, from: { videoId?: string; context?: string[] } = {}): { meaning: string | null; loading: boolean; failed: boolean; ask: () => void } {
  const key = `${language}>${locale}:${text}`;
  const [state, setState] = useState<{ key: string; meaning: string | null; loading: boolean } | null>(null);
  const now = state?.key === key ? state : null;
  const ask = () => {
    const sentence = text.trim();
    if (!sentence || language === locale || now?.loading || now?.meaning) return;
    const identity = { sentence, language, uiLanguage: locale };
    const kept = loadSentenceNote(identity)?.translation ?? null;
    setState({ key, meaning: kept, loading: !kept });
    if (kept) return;
    void translateUtterance({ text: sentence, locale, interfaceLanguage: locale, targetLanguage: language, sourceType: from.videoId ? "subtitle" : "conversation", videoId: from.videoId, context: from.context })
      .catch(() => null)
      .then((meaning) => {
        if (meaning) saveSentenceTranslation(identity, meaning);
        setState((current) => (current?.key === key ? { key, meaning, loading: false } : current));
      });
  };
  return { meaning: now?.meaning ?? null, loading: now?.loading ?? false, failed: now !== null && !now.loading && !now.meaning, ask };
}
