"use client";

import { useState } from "react";
import { SegmentRow, TurnWaitPicker, TutorSpeedPicker } from "@/components/speech/CallKit";
import type { UICopy } from "@/lib/copy";
import { wordQuizOpen } from "@/lib/exams";
import { setTalkShare, talkShareOn } from "@/lib/curriculum/talkQuiz";
import { getLearningLanguage } from "@/lib/learningLanguages";
import { bilingualPossible, readTutorLanguage, writeTutorLanguage, type TutorLanguage } from "@/lib/tutorLanguage";


/**
 * 튜터 설정 — 쓰는 말 · 말 빠르기 · 내 말 기다리기 · 퀴즈 예문 나누기. AI 채팅 ⋮과 튜터 화면이 같이 쓴다.
 * 눌러서 여는 자리에만 둔다(처음 그릴 때 이 폰의 값을 바로 읽음). 모두 이 폰에 하나씩만 기억하고 통화·채팅·듣기가 같이 읽는다.
 */
export function TutorSettings({
  ui,
  locale,
  targetLanguage,
  onTutorLanguage,
  speed = true,
  className = "",
}: {
  ui: UICopy;
  locale: string;
  targetLanguage: string;
  /** 고른 값을 바로 써야 하는 화면(채팅)만. */
  onTutorLanguage?: (mode: TutorLanguage) => void;
  /** 말 빠르기 — 튜터 화면은 그 튜터의 값(tutor/TutorPickers)을 따로 둔다. */
  speed?: boolean;
  className?: string;
}) {
  const [tutorLanguage, setTutorLanguage] = useState<TutorLanguage>(readTutorLanguage);
  const [talkShare, setTalkShareState] = useState(talkShareOn);
  const own = getLearningLanguage(targetLanguage).nativeLabel;
  return (
    <div data-tutor-settings className={className}>
      {bilingualPossible(targetLanguage, locale) ? (
        <SegmentRow
          data-tutor-language
          label={ui.tutorLanguage}
          value={tutorLanguage}
          options={(["target", "both"] as const).map((id) => ({ id, name: id === "target" ? own : `${own} + ${getLearningLanguage(locale).nativeLabel}` }))}
          onPick={(mode) => {
            setTutorLanguage(mode);
            writeTutorLanguage(mode);
            onTutorLanguage?.(mode);
          }}
          className="py-2"
        />
      ) : null}
      {speed ? <TutorSpeedPicker ui={ui} className="py-2" /> : null}
      <TurnWaitPicker ui={ui} className="py-2" />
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
