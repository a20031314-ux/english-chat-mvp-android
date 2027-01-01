"use client";

import { Asked } from "@/components/exam/opic/ExamParts";
import { PlayMine } from "@/components/exam/opic/Result";
import type { UICopy } from "@/lib/copy";
import type { Attempt } from "@/lib/exam/opic/store";

/** 무료로 한 문제를 말한 뒤 — 분석은 유료라 자물쇠, 누르면 요금제 창(PlanSheet). */

const mainButton = "min-h-12 rounded-full bg-platinum px-5 text-chat font-semibold text-canvas hover:bg-platinum-hover";

export function FreeEnd({ ui, attempt, onStudy, onPlans, onNext }: { ui: UICopy; attempt: Attempt; onStudy: () => void; onPlans: () => void; onNext?: () => void }) {
  const only = attempt.answers.length === 1 ? attempt.answers[0]! : null;
  return (
    <>
      {only ? (
        <section className="flex flex-col gap-3 pb-2">
          <Asked ui={ui} text={only.question.text} />
          {only.recording ? <div><PlayMine ui={ui} recording={only.recording} /></div> : null}
        </section>
      ) : null}
      {/* 다른 화면으로 가는 줄. */}
      <div className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        <button type="button" data-opic-study onClick={onStudy} className="flex min-h-14 w-full items-center gap-3 border-b border-line px-4 text-start text-chat text-ink hover:bg-white/5">
          <span className="min-w-0 flex-1">{ui.examStudy}</span>
          <span aria-hidden className="shrink-0 text-title text-slate-400 rtl:rotate-180">›</span>
        </button>
        <button type="button" data-opic-plans onClick={onPlans} className="flex min-h-14 w-full items-center gap-3 px-4 text-start text-chat text-ink hover:bg-white/5">
          <span className="min-w-0 flex-1">{ui.opicAnalyze}</span>
          <span aria-hidden className="shrink-0 text-body">🔒</span>
        </button>
      </div>
      {/* 이 화면의 다음 할 일 하나 — 늘 화면 맨 아래. */}
      {onNext ? (
        <div className="sticky bottom-0 -mx-4 mt-auto border-t border-line bg-canvas px-4 py-3">
          <button type="button" data-opic-continue onClick={onNext} className={`w-full ${mainButton}`}>{ui.quizNext}</button>
        </div>
      ) : null}
    </>
  );
}
