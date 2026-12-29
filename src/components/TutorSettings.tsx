"use client";

import { useState } from "react";
import { AiAvatar } from "@/components/AiTutorProfile";
import { TurnWaitPicker } from "@/components/speech/CallKit";
import { tutorChoices, type TutorGender } from "@/lib/chatPartner";
import type { UICopy } from "@/lib/copy";
import { wordQuizOpen } from "@/lib/exams";
import { setTalkShare, talkShareOn } from "@/lib/curriculum/talkQuiz";
import { getLearningLanguage } from "@/lib/learningLanguages";
import { useTutorGender, writeTutorGender } from "@/lib/tutorGender";
import { bilingualPossible, readTutorLanguage, writeTutorLanguage, type TutorLanguage } from "@/lib/tutorLanguage";
import { TUTOR_SPEEDS, useTutorSpeed, writeTutorSpeed } from "@/lib/tutorSpeed";

const chosenStyle = "bg-platinum text-slate-900";
const otherStyle = "text-slate-200 hover:bg-white/10";

/**
 * 튜터 설정 — 쓰는 말 · 목소리 · 말 빠르기 · 내 말 기다리기 · 퀴즈 예문 나누기. AI 채팅 ⋮과 튜터 프로필이 같이 쓴다.
 * 눌러서 여는 자리에만 둔다(처음 그릴 때 이 폰의 값을 바로 읽음). 모두 이 폰에 하나씩만 기억하고 통화·채팅·듣기가 같이 읽는다.
 */
export function TutorSettings({
  ui,
  locale,
  targetLanguage,
  onTutorLanguage,
  className = "",
}: {
  ui: UICopy;
  locale: string;
  targetLanguage: string;
  /** 고른 값을 바로 써야 하는 화면(채팅)만. */
  onTutorLanguage?: (mode: TutorLanguage) => void;
  className?: string;
}) {
  const [tutorLanguage, setTutorLanguage] = useState<TutorLanguage>(readTutorLanguage);
  const [talkShare, setTalkShareState] = useState(talkShareOn);
  const gender = useTutorGender(targetLanguage);
  const speed = useTutorSpeed();
  const own = getLearningLanguage(targetLanguage).nativeLabel;
  return (
    <div data-tutor-settings className={className}>
      {bilingualPossible(targetLanguage, locale) ? (
        <div className="border-t border-line px-3 py-2">
          <p className="text-meta text-slate-400">{ui.tutorLanguage}</p>
          <div className="mt-1 flex flex-col gap-1" role="group" aria-label={ui.tutorLanguage}>
            {(["target", "both"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={tutorLanguage === mode}
                onClick={() => {
                  setTutorLanguage(mode);
                  writeTutorLanguage(mode);
                  onTutorLanguage?.(mode);
                }}
                className={`rounded-lg px-2 py-1 text-start text-meta ${tutorLanguage === mode ? chosenStyle : otherStyle}`}
              >
                {mode === "target" ? own : `${own} + ${getLearningLanguage(locale).nativeLabel}`}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {/* 튜터 목소리: 이 언어의 여자·남자 튜터(이름 = 버튼), 채팅·통화·듣기가 같이 따라감(lib/tutorGender.ts). */}
      <div className="border-t border-line px-3 py-2" data-tutor-gender>
        <p className="text-meta text-slate-400">{ui.tutorVoice}</p>
        <div className="mt-1 flex gap-1" role="group" aria-label={ui.tutorVoice}>
          {(["f", "m"] as const satisfies readonly TutorGender[]).map((one) => (
            <button
              key={one}
              type="button"
              aria-pressed={gender === one}
              onClick={() => writeTutorGender(targetLanguage, one)}
              className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-lg px-1.5 py-1 text-meta ${gender === one ? chosenStyle : otherStyle}`}
            >
              <AiAvatar size={24} language={targetLanguage} gender={one} />
              <bdi className="truncate">{tutorChoices(targetLanguage)[one]}</bdi>
            </button>
          ))}
        </div>
      </div>
      <div className="border-t border-line px-3 py-2" data-tutor-speed>
        <p className="text-meta text-slate-400">{ui.tutorSpeed} ×</p>
        <div className="mt-1 flex gap-0.5" role="group" aria-label={ui.tutorSpeed}>
          {TUTOR_SPEEDS.map((one) => (
            <button
              key={one}
              type="button"
              aria-pressed={speed === one}
              onClick={() => writeTutorSpeed(one)}
              className={`min-w-0 flex-1 rounded-lg py-1 text-meta tabular-nums ${speed === one ? chosenStyle : otherStyle}`}
            >
              {one}
            </button>
          ))}
        </div>
      </div>
      <TurnWaitPicker ui={ui} className="border-t border-line px-3 py-2" />
      {/* 대화의 튜터 문장을 모두의 퀴즈 예문으로(걸러서, lib/curriculum/talkQuiz.ts — 기본 켬, 처리방침 2026-11-01). 단어 퀴즈가 있는 언어만(보내는 곳이 퀴즈라). */}
      {wordQuizOpen(targetLanguage) ? (
        <button
          type="button"
          data-talk-share
          aria-pressed={talkShare}
          onClick={() => {
            setTalkShare(!talkShare);
            setTalkShareState(!talkShare);
          }}
          className="flex w-full items-center gap-2 border-t border-line px-3 py-2 text-start text-meta text-slate-100 hover:bg-white/10"
        >
          <span aria-hidden className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${talkShare ? "border-good bg-good/20 text-good" : "border-line"}`}>
            {talkShare ? "✓" : ""}
          </span>
          <span className="min-w-0 flex-1">{ui.talkShare}</span>
        </button>
      ) : null}
    </div>
  );
}
