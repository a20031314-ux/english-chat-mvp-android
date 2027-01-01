"use client";

import { useSyncExternalStore } from "react";
import { MenuCard } from "@/components/Controls";
import { SentenceFix } from "@/components/SentenceFix";
import { TutorList } from "@/components/tutor/TutorList";
import { CallRow } from "@/components/CallList";
import { TutorDemo } from "@/components/TutorDemo";
import { sendAppIntent } from "@/lib/appIntents";
import type { Locale, UICopy } from "@/lib/copy";
import type { LearningLanguageCode } from "@/lib/learningLanguages";
import { wordQuizOpen } from "@/lib/exams";
import { sentenceFixOpen } from "@/lib/sentenceFixOpen";
import { readCalls, readCallsOnServer, subscribeCalls } from "@/lib/roleplay/callStore";

/** 지난 통화는 이만큼만, 나머지는 통화 기록 목록(CallList). 영어는 줄 하나 — 누르면 그 목록(사용자 2026-12-31). */
const SHOWN_CALLS = 5;

/**
 * 회화 탭(커뮤니티를 숨긴 동안) — 튜터 목록(기본 튜터 · 내가 만든 튜터 · + 카드, 누르면 튜터 화면) · 지난 통화. 문장 고치기는 숨김(lib/sentenceFixOpen.ts).
 * 커뮤니티를 다시 열면 이 자리에 1:1·단체방까지 있는 대화 목록(rooms/MessagesTab)이 온다. 광고 없음.
 */
export function SoloTalkTab({
  ui,
  locale,
  targetLanguage,
  canCall,
}: {
  ui: UICopy;
  locale: Locale;
  targetLanguage: LearningLanguageCode;
  canCall: boolean;
}) {
  const calls = useSyncExternalStore(subscribeCalls, readCalls, readCallsOnServer).filter((call) => call.language === targetLanguage);
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-2">
      <h1 className="sr-only">{ui.homeTabSpeak}</h1>
      <div className="pb-4 pt-2">
        <div className="mx-auto flex max-w-2xl flex-col gap-3">
          <TutorList ui={ui} locale={locale} language={targetLanguage} canCall={canCall} />
          {canCall && targetLanguage === "en" && !calls.length ? <TutorDemo ui={ui} /> : null}
          {sentenceFixOpen() ? <SentenceFix ui={ui} locale={locale} targetLanguage={targetLanguage} /> : null}
          {canCall && calls.length ? (
            <section data-past-calls className="flex flex-col gap-2">
              <MenuCard icon="record" tone="gray" size="small" label={ui.callRecordsTitle} onClick={() => sendAppIntent("openCall", {})} />
              {wordQuizOpen(targetLanguage) ? (
                <ol className="flex flex-col gap-2">
                  {calls.slice(0, SHOWN_CALLS).map((call) => (
                    <CallRow key={call.id} call={call} ui={ui} locale={locale} onLeave={() => undefined} />
                  ))}
                </ol>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
