"use client";

import { useEffect, useState } from "react";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { DictionarySheet } from "@/components/studyMap/Dictionary";
import { ladderName } from "@/components/studyMap/Growth";
import type { QuizRoundEnd } from "@/components/studyMap/InlineQuiz";
import { TodayCards } from "@/components/studyMap/TodayCards";
import { openLesson } from "@/lib/appIntents";
import type { UICopy } from "@/lib/copy";
import { reviewLabel } from "@/lib/curriculum/dailyPlan";

/**
 * 퀴즈 한 판(10문제)의 끝 화면 — 맞은 수 · 다시 볼 것(틀린 것, 누르면 그 카드) · 다음 할 것(홈 오늘의 학습과 같은 줄) · 광고 하나.
 * 이어서 하기는 광고 없이 다음 문제로, 닫기는 부르는 쪽(전면 광고 자리 quizEnd).
 */
export function QuizEnd({
  ui,
  locale,
  language,
  end,
  grammarName,
  onShown,
  onClose,
}: {
  ui: UICopy;
  locale: string;
  language: string;
  end: QuizRoundEnd;
  grammarName: (stage: number, index: number) => string;
  /** 이 화면이 떠 있는 동안 true. */
  onShown: (shown: boolean) => void;
  onClose: () => void;
}) {
  const [word, setWord] = useState<string | null>(null);
  useEffect(() => {
    onShown(true);
    return () => onShown(false);
  }, [onShown]);
  const label = (key: string) => {
    if (key.startsWith("g|")) {
      const [stage, index] = key.slice(2).split(":").map(Number);
      return grammarName(stage ?? 0, index ?? 0) || ladderName(language, locale, key);
    }
    return reviewLabel(language, key) || ladderName(language, locale, key);
  };
  const missed = end.missed.map((key) => ({ key, name: label(key) })).filter((one) => one.name);
  return (
    <div data-quiz-end className="flex flex-col gap-6 pb-4 pt-6">
      <p className="text-center text-title font-semibold text-ink">{ui.quizScore.replace("{n}", String(end.right)).replace("{m}", String(end.total))}</p>
      {missed.length ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-note font-semibold text-ink">{ui.quizReviewTitle}</h3>
          <ul className="flex flex-col gap-2">
            {missed.map((one) => (
              <li key={one.key}>
                <button
                  type="button"
                  data-quiz-missed={one.key}
                  onClick={() => (one.key.startsWith("w|") ? setWord(one.key.slice(2)) : openLesson({ language, key: one.key, peek: true }))}
                  className="flex min-h-11 w-full items-center gap-2 rounded-xl bg-white/5 px-3 py-2.5 text-start hover:bg-white/10"
                >
                  <span aria-hidden className="shrink-0 text-note text-bad">✗</span>
                  <span dir="auto" className="min-w-0 flex-1 truncate text-chat text-ink">{one.name}</span>
                  <span aria-hidden className="shrink-0 text-title text-slate-400 rtl:rotate-180">›</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <TodayCards ui={ui} language={language} locale={locale} title={ui.quizNextTitle} onLeave={onClose} />
      <div className="flex gap-2">
        <button type="button" data-quiz-end-close onClick={onClose} className="min-h-11 flex-1 rounded-xl border border-line px-4 text-note text-slate-200 hover:bg-white/5">
          {ui.billingClose}
        </button>
        <button type="button" data-quiz-continue onClick={end.onContinue} className="min-h-11 flex-1 rounded-xl bg-platinum px-4 text-note font-semibold text-canvas hover:bg-platinum-hover">
          {ui.mapContinue}
        </button>
      </div>
      {/* 퀴즈 10문제 끝 화면, 버튼 아래 네이티브 하나(한 줄 넘게 띄움). */}
      <NativeAdSlot feedId="results" slotKey="quizbank-end" spaced />
      {word ? <DictionarySheet ui={ui} language={language} locale={locale} word={word} onClose={() => setWord(null)} /> : null}
    </div>
  );
}
