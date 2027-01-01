"use client";

import type { ReactNode } from "react";
import { INLINE_BUTTON, IconButton } from "@/components/Controls";
import { EXAM_SPEECH, EXAM_VOICE } from "@/components/exam/opic/QuestionScreen";
import { DictNotes } from "@/components/studyMap/DictNotes";
import { TTSButton } from "@/components/TTSButton";
import { useLineMeaning } from "@/hooks/useLineMeaning";
import type { UICopy } from "@/lib/copy";
import type { ExamScreen } from "@/lib/exam/kit";

/**
 * 문장 하나 — 시험 탭 어디서든 문장을 누르면 나오는 같은 화면(OPIc 스크립트·추천 스크립트, TOEIC·TOEFL의 근거 문장).
 * 문장 → 뜻 → 듣기 → 📕. 읽는 화면이라 맨 아래 버튼이 없다.
 */
export function SentenceBody({ ui, locale, label, top, en, ko, own = false, children, place, count, onMove }: { ui: UICopy; locale: ExamScreen["locale"]; /** 문장이 놓인 상황. */ label?: string; /** 자리를 바꾸거나 고치는 칸 — 없으면 문장 그대로. */ top?: ReactNode; en: string; /** 넣어 둔 해석(한국어 앱, 고치지 않은 줄). */ ko?: string; /** 내가 쓴 말이 들었나. */ own?: boolean; children?: ReactNode; place?: number; count?: number; onMove?: (to: number) => void }) {
  const asked = useLineMeaning(en, "en", locale);
  const meaning = ko || asked.meaning;
  return (
    <>
      <section data-study-sentence className="flex flex-col gap-2">
        {label || onMove ? (
          <div className="flex min-h-11 items-center">
            <p className="min-w-0 flex-1 text-note text-slate-400">{label}</p>
            {onMove && count! > 1 ? (
              <div className="-me-2.5 flex">
                <IconButton data-study-prev name="back" label={ui.studyChapterPrev} disabled={place === 0} onClick={() => onMove(place! - 1)} />
                <IconButton data-study-next name="go" label={ui.studyChapterNext} disabled={place === count! - 1} onClick={() => onMove(place! + 1)} />
              </div>
            ) : null}
          </div>
        ) : null}
        {top ?? <p lang="en" dir="ltr" className="text-focus font-bold leading-snug text-ink">{en}</p>}
        {meaning ? <p lang={locale} dir="auto" data-study-meaning className="text-chat leading-relaxed text-slate-300">{meaning}</p> : null}
        <div className="-ms-2.5 flex flex-wrap items-center gap-x-4">
          {/* 앱이 쓴 문장만 공용 목소리로 — 내가 쓴 말이 들면 이 폰에서만 듣는다. */}
          <TTSButton text={en} lang={EXAM_SPEECH} voice={own ? undefined : EXAM_VOICE} ariaLabel={ui.listen} />
          {locale === "en" || meaning ? null : (
            <button type="button" data-study-translate disabled={asked.loading} onClick={asked.ask} className={INLINE_BUTTON}>
              {asked.loading ? ui.translating : ui.translation}
            </button>
          )}
        </div>
        <DictNotes key={en} text={en} language="en" locale={locale} />
      </section>
      {children}
    </>
  );
}
