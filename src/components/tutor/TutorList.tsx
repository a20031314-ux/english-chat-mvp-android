"use client";

import { useState, useSyncExternalStore } from "react";
import { CALL_BUTTON, IconButton, LineIcon, MenuCard } from "@/components/Controls";
import { TutorMaker } from "@/components/tutor/TutorMaker";
import { TutorPage } from "@/components/tutor/TutorPage";
import { TutorScenes } from "@/components/tutor/TutorScenes";
import { sendAppIntent } from "@/lib/appIntents";
import type { UICopy } from "@/lib/copy";
import type { LearningLanguageCode } from "@/lib/learningLanguages";
import { readCalls, readCallsOnServer, subscribeCalls } from "@/lib/roleplay/callStore";
import { tutorCopy } from "@/lib/tutors/copy";
import { isBase, readTalk, TUTORS_MAX } from "@/lib/tutors/myTutors";
import { useTutors } from "@/lib/tutors/useTutors";

type Open = { at: "page"; id: string } | { at: "scenes" } | { at: "make" };

/**
 * 회화 탭의 위쪽 — 튜터를 고르지 않고 바로 통화한다(사용자 2027-01-01 "회화는 아직 튜터를 선택해야해?").
 * 맨 위 카드가 마지막에 통화한 튜터(처음에는 기본 튜터), 연필은 그 튜터의 화면. 아래로 상황별 통화 · 다른 튜터들 · 추가.
 */
export function TutorList({ ui, locale, language, canCall }: { ui: UICopy; locale: string; language: LearningLanguageCode; canCall: boolean }) {
  const t = tutorCopy(locale);
  const tutors = useTutors(language);
  const calls = useSyncExternalStore(subscribeCalls, readCalls, readCallsOnServer);
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);
  const last = calls.find((one) => one.language === language)?.tutorId;
  const now = tutors.find((one) => one.id === last) ?? tutors[0]!;
  const again = !isBase(now) && Boolean(readTalk(now.id));
  return (
    <>
      <div className="flex flex-col gap-3" data-tutor-list>
        <div data-tutor-now={now.id} className="flex flex-col gap-5 rounded-2xl bg-surface-raised p-5">
          <div className="-me-2.5 flex items-center gap-3">
            <p className="min-w-0 flex-1 truncate text-focus font-bold text-ink"><bdi>{now.name}</bdi></p>
            <IconButton name="edit" data-tutor-card={now.id} label={`${now.name} ${t.edit}`} onClick={() => setOpen({ at: "page", id: now.id })} />
          </div>
          {canCall ? <button type="button" data-call-door onClick={() => sendAppIntent("startCall", { tutorId: now.id, ...(again ? { again: true } : {}) })} className={CALL_BUTTON}>{again ? t.callOn : t.call}</button> : null}
        </div>
        {canCall ? <MenuCard data-tutor-scenes-door icon="script" tone="sky" label={t.scenes} onClick={() => setOpen({ at: "scenes" })} /> : null}
        {tutors.filter((tutor) => tutor.id !== now.id).map((tutor) => <MenuCard key={tutor.id} data-tutor-card={tutor.id} icon="person" tone="violet" label={tutor.name} onClick={() => setOpen({ at: "page", id: tutor.id })} />)}
        {tutors.length <= TUTORS_MAX ? (
          <button type="button" data-tutor-add aria-label={t.add} onClick={() => setOpen({ at: "make" })} className="grid min-h-18 place-items-center rounded-2xl bg-surface-raised text-info hover:bg-white/10">
            <LineIcon name="plus" className="size-8" />
          </button>
        ) : null}
      </div>
      {open?.at === "make" ? <TutorMaker locale={locale} lang={language} onClose={close} onSaved={(tutor) => setOpen({ at: "page", id: tutor.id })} /> : null}
      {open?.at === "page" ? <TutorPage ui={ui} locale={locale} language={language} tutorId={open.id} canCall={canCall} onClose={close} /> : null}
      {open?.at === "scenes" ? <TutorScenes ui={ui} locale={locale} tutor={now} onClose={close} onCall={(scene, twist) => { close(); sendAppIntent("startCall", { tutorId: now.id, scene, twist }); }} /> : null}
    </>
  );
}
