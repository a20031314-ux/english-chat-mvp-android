"use client";

import { SegmentRow, SPEED_OPTIONS, TutorSpeedPicker } from "@/components/speech/CallKit";
import type { UICopy } from "@/lib/copy";
import { MANNERS, MOODS, type Manner, type Mood } from "@/lib/roleplay/cast";
import { useTutorSpeed } from "@/lib/tutorSpeed";
import { tutorCopy } from "@/lib/tutors/copy";
import { isBase, TUTOR_LEVELS, type MyTutor } from "@/lib/tutors/myTutors";

/** 튜터 화면과 통화 일시정지 화면이 같이 쓰는 고르기 — 바꾸면 그 튜터에 바로 저장(부르는 쪽 onTutor). */
type Props = { locale: string; tutor: MyTutor; onTutor: (next: MyTutor) => void; className?: string };

/** 말 빠르기와 난이도. 기본 튜터의 말 빠르기는 앱 전체의 값(채팅·듣기와 같음). */
export function TutorPace({ ui, locale, tutor, onTutor, className = "" }: Props & { ui: UICopy }) {
  const t = tutorCopy(locale);
  const appSpeed = useTutorSpeed();
  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      {isBase(tutor) ? <TutorSpeedPicker ui={ui} /> : <SegmentRow data-tutor-speed label={`${ui.tutorSpeed} ×`} value={tutor.speed ?? appSpeed} options={SPEED_OPTIONS} onPick={(speed) => onTutor({ ...tutor, speed })} />}
      <SegmentRow data-tutor-level label={t.level} value={tutor.level ?? "auto"} options={TUTOR_LEVELS.map((id) => ({ id, name: t[`level_${id}`] }))} onPick={(level) => onTutor({ ...tutor, level })} />
    </div>
  );
}

/** 말투와 분위기(분위기는 영어 목소리만). 고른 것을 다시 누르면 안 고른 것으로. */
export function TutorTone({ locale, tutor, onTutor, className = "" }: Props) {
  const t = tutorCopy(locale);
  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      <SegmentRow data-tutor-manner label={t.manner} value={tutor.manner} options={(Object.keys(MANNERS) as Manner[]).map((id) => ({ id, name: t[`manner_${id}`] }))} onPick={(manner) => onTutor({ ...tutor, manner: manner === tutor.manner ? undefined : manner })} />
      {tutor.lang === "en" ? <SegmentRow data-tutor-mood label={t.mood} value={tutor.mood} options={(Object.keys(MOODS) as Mood[]).map((id) => ({ id, name: t[`mood_${id}`] }))} onPick={(mood) => onTutor({ ...tutor, mood: mood === tutor.mood ? undefined : mood })} /> : null}
    </div>
  );
}
