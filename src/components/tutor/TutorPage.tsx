"use client";

import { useEffect, useMemo, useState } from "react";
import { BottomBar, CALL_BUTTON, DELETE_BUTTON, GoRow, ICON_BUTTON, LineIcon } from "@/components/Controls";
import { Plain } from "@/components/exam/opic/ExamParts";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { TutorMaker, voiceLabels, type MakerStep } from "@/components/tutor/TutorMaker";
import { TutorPace } from "@/components/tutor/TutorPickers";
import { TutorScenes } from "@/components/tutor/TutorScenes";
import { TutorSettings } from "@/components/TutorSettings";
import { sendAppIntent } from "@/lib/appIntents";
import type { UICopy } from "@/lib/copy";
import type { LearningLanguageCode } from "@/lib/learningLanguages";
import { CALL_NOTES_EVENT, readCallNotes } from "@/lib/roleplay/callNotes";
import { readCalls, subscribeCalls } from "@/lib/roleplay/callStore";
import { HOMEWORK_EVENT, readHomework } from "@/lib/roleplay/replay";
import { homeworkOf, lastMemoOf } from "@/lib/roleplay/tutorDesk";
import { tutorAbout } from "@/lib/tutorAbout";
import { tutorCopy } from "@/lib/tutors/copy";
import { isBase, readTalk, removeTutor, saveTutor, voiceGender, type MyTutor } from "@/lib/tutors/myTutors";
import { useTutors } from "@/lib/tutors/useTutors";
import { useAiChatOpen } from "@/lib/useAiChatOpen";

/** 이 튜터 몫 — 남은 숙제와 지난 통화의 메모(이 폰). */
function useDesk(language: string, tutor: MyTutor) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const again = () => setTick((n) => n + 1);
    const off = subscribeCalls(again);
    const events = ["focus", "storage", CALL_NOTES_EVENT, HOMEWORK_EVENT];
    for (const event of events) window.addEventListener(event, again);
    return () => {
      off();
      for (const event of events) window.removeEventListener(event, again);
    };
  }, []);
  return useMemo(() => {
    void tick;
    const id = isBase(tutor) ? undefined : tutor.id;
    const notes = readCallNotes(language);
    const homework = homeworkOf(readHomework(globalThis.localStorage, language), notes, readCalls().map((call) => call.id), id);
    const talk = id ? readTalk(id) : null;
    return { homework: homework?.done ? null : homework, talk, memo: talk?.summary ?? lastMemoOf(notes, id)?.summary };
  }, [language, tutor, tick]);
}

/**
 * 튜터 하나의 화면 — 통화하고(맨 아래), 상황을 고르고, 항목마다 설정을 바꾸는 곳.
 * 기본 튜터도 같은 화면이고, 삭제 대신 처음 설정으로 되돌린다.
 */
export function TutorPage({ ui, locale, language, tutorId, canCall, onClose }: { ui: UICopy; locale: string; language: LearningLanguageCode; tutorId: string; canCall: boolean; onClose: () => void }) {
  const tutor = useTutors(language).find((one) => one.id === tutorId);
  // 다른 기기에서 지운 튜터면 닫는다.
  useEffect(() => {
    if (!tutor) onClose();
  }, [tutor, onClose]);
  return tutor ? <Page ui={ui} locale={locale} language={language} tutor={tutor} canCall={canCall} onClose={onClose} /> : null;
}

function Page({ ui, locale, language, tutor, canCall, onClose }: { ui: UICopy; locale: string; language: LearningLanguageCode; tutor: MyTutor; canCall: boolean; onClose: () => void }) {
  const t = tutorCopy(locale);
  const base = isBase(tutor);
  const chatOpen = useAiChatOpen();
  const desk = useDesk(language, tutor);
  const [edit, setEdit] = useState<MakerStep | null>(null);
  const [scenes, setScenes] = useState(false);
  const [sure, setSure] = useState(false);
  const call = (more: Omit<Parameters<typeof sendAppIntent<"startCall">>[1], "tutorId" | "resumeId"> = {}) => {
    onClose();
    sendAppIntent("startCall", { tutorId: tutor.id, ...more });
  };
  const voice = voiceLabels(t, language).find((one) => one.id === tutor.voice)?.name ?? "";
  const rows: [MakerStep, string, string][] = [
    ["name", t.name, tutor.name],
    ["type", t.who, tutor.role || ui.talkAiTutor],
    ...(tutor.job ? [["job", tutor.type === "interview" ? t.applyJob : t.job, tutor.job] as [MakerStep, string, string]] : tutor.me ? [["own", t.me, tutor.me] as [MakerStep, string, string]] : []),
    ["traits", t.traits, tutor.traits.map((id) => t[`trait_${id}`]).join(", ") || t.twistNone],
    ["manner", t.manner, tutor.manner ? t[`manner_${tutor.manner}`] : t.twistNone],
    ["voice", t.voice, [language === "en" ? (voiceGender(tutor) === "f" ? t.female : t.male) : "", voice, tutor.mood && language === "en" ? t[`mood_${tutor.mood}`] : ""].filter(Boolean).join(" · ")],
    ["about", t.about, tutor.about || (base ? tutorAbout(language, voiceGender(tutor), locale) : "") || t.twistNone],
  ];
  return (
    <FullScreenLayer>
      <Plain title={tutor.name} back={ui.billingClose} onBack={onClose}>
        {desk.memo ? <p data-tutor-memo dir="auto" className="whitespace-pre-line text-chat leading-relaxed text-ink">{desk.memo}</p> : null}
        <div>
          {canCall ? <GoRow data-tutor-scenes-door label={t.scenes} onClick={() => setScenes(true)} /> : null}
          {canCall && desk.talk ? <GoRow data-tutor-new-call label={t.callNew} onClick={() => call()} /> : null}
          {desk.homework ? <GoRow data-tutor-homework label={ui.homeworkTag} onClick={() => { onClose(); sendAppIntent("openCall", { id: desk.homework!.callId, replay: true }); }} /> : null}
          {chatOpen && base ? <GoRow data-chat-door label={ui.homeTabChat} onClick={() => { onClose(); sendAppIntent("openTab", { tab: "chat" }); }} /> : null}
        </div>
        <dl className="mt-4">
          {rows.map(([step, name, value]) => (
            <div key={step} className="flex items-center gap-3 border-b border-line py-2">
              <div className="min-w-0 flex-1">
                <dt className="text-note text-slate-400">{name}</dt>
                <dd className="mt-0.5 text-chat text-ink"><bdi>{value}</bdi></dd>
              </div>
              <button type="button" data-tutor-edit={step} aria-label={`${name} ${t.edit}`} onClick={() => setEdit(step)} className={ICON_BUTTON}>
                <LineIcon name="edit" />
              </button>
            </div>
          ))}
        </dl>
        <TutorPace ui={ui} locale={locale} tutor={tutor} onTutor={saveTutor} className="mt-4" />
        <TutorSettings ui={ui} locale={locale} targetLanguage={language} speed={false} />
        {base && !tutor.at ? null : (
          <button
            type="button"
            data-tutor-remove
            aria-label={base ? t.reset : t.remove}
            onClick={() => {
              if (!base && !sure) return setSure(true);
              if (!base) onClose();
              removeTutor(tutor.id);
            }}
            className={DELETE_BUTTON}
          >
            {base ? t.reset : sure ? t.remove : <LineIcon name="trash" />}
          </button>
        )}
        {canCall ? (
          <BottomBar>
            <button type="button" data-call-door onClick={() => call(desk.talk ? { again: true } : {})} className={CALL_BUTTON}>
              {desk.talk ? t.callOn : t.call}
            </button>
          </BottomBar>
        ) : null}
      </Plain>
      {edit ? <TutorMaker locale={locale} lang={language} tutor={tutor} only={edit} onClose={() => setEdit(null)} onSaved={() => setEdit(null)} /> : null}
      {scenes ? <TutorScenes locale={locale} tutor={tutor} onClose={() => setScenes(false)} onCall={(scene, twist) => call({ scene, twist })} /> : null}
    </FullScreenLayer>
  );
}
