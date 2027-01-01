"use client";

import { Plain } from "@/components/exam/opic/ExamParts";
import { SentenceBody } from "@/components/exam/SentenceScreen";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import type { Locale, UICopy } from "@/lib/copy";

/** 문장 하나를 화면 전체에 덮어 연다 — TOEIC·TOEFL 해설에서 칠한 문장을 누르면. */
export function SentenceLayer({ ui, locale, en, ko, onClose }: { ui: UICopy; locale: Locale; en: string; ko?: string; onClose: () => void }) {
  return (
    <FullScreenLayer>
      <Plain title={ui.inspectTabSentence} back={ui.guideClose} onBack={onClose}>
        <SentenceBody ui={ui} locale={locale} en={en} ko={locale === "ko" ? ko : undefined} />
      </Plain>
    </FullScreenLayer>
  );
}
