"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconButton } from "@/components/Controls";
import { LineMeaning } from "@/components/conversation/LineMeaning";
import { DictNotes } from "@/components/studyMap/DictNotes";
import { TTSButton } from "@/components/TTSButton";
import { useLearningLanguageOptional } from "@/contexts/LearningLanguageContext";
import type { Locale, UICopy } from "@/lib/copy";
import { DEFAULT_LEARNING_LANGUAGE_CODE } from "@/lib/learningLanguages";
import { isIosApp } from "@/lib/platform";
import { WebReader } from "@/plugins/webReader";

const LONGEST = 800;

/** 다른 앱에서 고르거나 공유한 글(안드로이드만) — 그 글과 뜻, 듣기, 사전 주석. */
export function SharedText({ ui, locale, children }: { ui: UICopy; locale: Locale; children?: ReactNode }) {
  const language = useLearningLanguageOptional()?.targetLanguage ?? DEFAULT_LEARNING_LANGUAGE_CODE;
  const [text, setText] = useState("");
  const last = useRef({ text: "", at: 0 });
  useEffect(() => {
    // iOS엔 이 네이티브 플러그인이 없어 부르면 오류만 남는다.
    if (isIosApp()) return;
    let gone = false;
    let handle: { remove: () => Promise<void> } | null = null;
    const take = (raw: string | undefined) => {
      const next = (raw ?? "").replace(/\s+/g, " ").trim().slice(0, LONGEST);
      if (!next || gone) return;
      // 두 길로 같은 글이 잇달아 올 수 있다.
      if (next === last.current.text && Date.now() - last.current.at < 2000) return;
      last.current = { text: next, at: Date.now() };
      setText(next);
    };
    void WebReader.addListener("captureText", (payload) => take(payload.text)).then((next) => {
      if (gone) void next.remove();
      else handle = next;
    });
    void WebReader.takePendingText().then((result) => take(result.text)).catch(() => {});
    return () => {
      gone = true;
      void handle?.remove();
    };
  }, []);
  const close = () => setText("");
  return (
    <>
      {children}
      {text ? (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60" onClick={close}>
          <div role="dialog" aria-modal="true" aria-label={ui.inspectTabSentence} data-shared-text onClick={(event) => event.stopPropagation()} className="flex max-h-[80vh] w-full max-w-md flex-col gap-2 overflow-y-auto rounded-t-2xl bg-surface px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">
            <IconButton name="close" label={ui.insightClose} onClick={close} className="-me-2.5 self-end" />
            <p lang={language} dir="auto" className="text-title leading-relaxed text-ink">{text}</p>
            <LineMeaning ui={ui} text={text} language={language} locale={locale} />
            <TTSButton text={text} ariaLabel={ui.listen} className="-ms-2.5 self-start" />
            <DictNotes key={text} text={text} language={language} locale={locale} />
          </div>
        </div>
      ) : null}
    </>
  );
}
