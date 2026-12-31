"use client";

import { useState } from "react";
import { LineIcon } from "@/components/Controls";
import { TutorMaker } from "@/components/tutor/TutorMaker";
import { TutorPage } from "@/components/tutor/TutorPage";
import type { UICopy } from "@/lib/copy";
import type { LearningLanguageCode } from "@/lib/learningLanguages";
import { tutorCopy } from "@/lib/tutors/copy";
import { isBase, TUTORS_MAX } from "@/lib/tutors/myTutors";
import { useTutors } from "@/lib/tutors/useTutors";

const CARD = "flex min-h-36 flex-col rounded-2xl bg-surface-raised p-4 text-start hover:bg-white/10";

/** 튜터 고르기 — 기본 튜터, 내가 만든 튜터들, 끝에 + 카드. 모두 같은 크기, 누르면 그 튜터의 화면. */
export function TutorList({ ui, locale, language, canCall }: { ui: UICopy; locale: string; language: LearningLanguageCode; canCall: boolean }) {
  const t = tutorCopy(locale);
  const tutors = useTutors(language);
  const [open, setOpen] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
  return (
    <>
      <div className="grid auto-rows-fr grid-cols-2 gap-3" data-tutor-list>
        {tutors.map((tutor) => (
          <button key={tutor.id} type="button" data-tutor-card={tutor.id} onClick={() => setOpen(tutor.id)} className={`${CARD} justify-end gap-1`}>
            <span dir="auto" className="line-clamp-2 text-heading font-bold text-ink">{tutor.name}</span>
            <span dir="auto" className="line-clamp-2 text-note text-slate-400">{tutor.role || (isBase(tutor) ? ui.talkAiTutor : "")}</span>
          </button>
        ))}
        {tutors.length <= TUTORS_MAX ? (
          <button type="button" data-tutor-add aria-label={t.add} onClick={() => setMaking(true)} className={`${CARD} items-center justify-center text-info`}>
            <LineIcon name="plus" className="size-8" />
          </button>
        ) : null}
      </div>
      {making ? <TutorMaker locale={locale} lang={language} onClose={() => setMaking(false)} onSaved={(tutor) => { setMaking(false); setOpen(tutor.id); }} /> : null}
      {open ? <TutorPage ui={ui} locale={locale} language={language} tutorId={open} canCall={canCall} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
