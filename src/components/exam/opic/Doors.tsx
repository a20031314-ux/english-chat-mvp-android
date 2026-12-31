"use client";

import { ACT_BUTTON, BottomBar, GoRow } from "@/components/Controls";
import { Asked } from "@/components/exam/opic/ExamParts";
import { PlayMine } from "@/components/exam/opic/Result";
import type { UICopy } from "@/lib/copy";
import type { Attempt } from "@/lib/exam/opic/store";

/** 분석이 유료인 자리 — 무료로 한 문제를 말한 뒤(FreeEnd)와 이번 달 몫을 다 쓴 유료(UsedUp). */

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
      <div>
        <GoRow label={ui.examStudy} data-opic-study onClick={onStudy} />
        <GoRow label={ui.opicAnalyze} locked data-opic-plans onClick={onPlans} />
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

export function UsedUp({ ui, left, onPlans }: { ui: UICopy; left: number; onPlans: () => void }) {
  return (
    <>
      <p data-opic-used className="text-chat text-ink">{ui.opicLeft.replace("{n}", String(left))}</p>
      <button type="button" data-opic-plans onClick={onPlans} className={ACT_BUTTON}>{ui.opicPlans}</button>
    </>
  );
}
