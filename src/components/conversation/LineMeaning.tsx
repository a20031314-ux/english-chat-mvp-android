"use client";

import { useEffect } from "react";
import { useLineMeaning } from "@/hooks/useLineMeaning";
import type { UICopy } from "@/lib/copy";

/** 누른 문장의 뜻 한 줄 — 나타나면 받아 온다. 통화 줄, 다른 앱에서 보낸 글처럼 미리 써 둔 해석이 없는 곳에. */
export function LineMeaning({ ui, text, language, locale, known, videoId, context, light = false }: { ui: UICopy; text: string; language: string; locale: string; /** 이미 있는 해석. */ known?: string; videoId?: string; context?: string[]; /** 밝은 바탕 위. */ light?: boolean }) {
  const { meaning, loading, failed, ask } = useLineMeaning(text, language, locale, { videoId, context });
  useEffect(() => {
    if (!known) ask();
    // 글이 바뀔 때만.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, language, locale, known]);
  if (language === locale) return null;
  return (
    <p dir="auto" data-line-meaning aria-live="polite" className={`text-note leading-relaxed ${failed && !known ? "text-bad" : light ? "text-slate-700" : "text-slate-300"}`}>
      {known || meaning || (loading ? ui.translating : failed ? ui.exploreFailed : "")}
    </p>
  );
}
