"use client";

import { ACT_BUTTON, BottomBar, GoRow } from "@/components/Controls";
import { Asked } from "@/components/exam/opic/ExamParts";
import { PlayMine } from "@/components/exam/opic/Result";
import type { UICopy } from "@/lib/copy";
import type { Attempt } from "@/lib/exam/opic/store";

/** 무료로 한 문제를 말한 뒤 — 분석은 유료라 자물쇠, 누르면 요금제 창(PlanSheet). 요금제를 팔지 않는 앱이면 줄이 없다(onPlans null). */

export function FreeEnd({ ui, attempt, onStudy, onPlans, onNext }: { ui: UICopy; attempt: Attempt; onStudy: () => void; onPlans: (() => void) | null; onNext?: () => void }) {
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
      <div>
        <GoRow label={ui.examStudy} data-opic-study onClick={onStudy} />
        {onPlans ? <GoRow label={ui.opicAnalyze} locked data-opic-plans onClick={onPlans} /> : null}
      </div>
      {/* 이 화면의 다음 할 일 하나 — 늘 화면 맨 아래. */}
      {onNext ? (
        <BottomBar>
          <button type="button" data-opic-continue onClick={onNext} className={ACT_BUTTON}>{ui.quizNext}</button>
        </BottomBar>
      ) : null}
    </>
  );
}
