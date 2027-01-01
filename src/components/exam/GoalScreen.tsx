"use client";

import { useEffect, useState } from "react";
import { ACT_BUTTON, BottomBar, MarkKey, StateMark, type Mark } from "@/components/Controls";
import { ItemPractice } from "@/components/exam/ItemPractice";
import { ExamLayer } from "@/components/exam/TypeMap";
import type { ItemExam } from "@/lib/exam/items";
import { examText, type ExamScreen } from "@/lib/exam/kit";
import { onExamRecords } from "@/lib/exam/marks";
import { goalUnit, levelOf, readProgress, type Level } from "@/lib/exam/mastery";
import { GOALS, pointsOf } from "@/lib/exam/points";

const MARK: Record<Level, Mark> = { sure: "full", learning: "half", none: "empty" };

/** 목표 범위 — 그 점수를 목표로 확실히 익힐 항목 전부와 익힌 수. 수를 보이는 화면은 모의고사 결과와 여기뿐(사용자 2027-01-01). */
export function GoalScreen({ exam, ui, locale, onClose }: ExamScreen & { exam: ItemExam }) {
  const [open, setOpen] = useState(false);
  const [, setArrived] = useState(0);
  useEffect(() => onExamRecords(() => setArrived((n) => n + 1)), []);
  const goal = GOALS[exam]!;
  const title = ui.examGoal.replace("{n}", String(goal.score));
  if (open) return <ItemPractice exam={exam} ui={ui} locale={locale} goal={{ name: title }} onClose={() => setOpen(false)} />;
  const progress = readProgress(exam);
  const all = pointsOf(exam);
  const names: Record<Level, string> = { sure: ui.examGoalSure, learning: ui.examGoalLearning, none: ui.examGoalNone };
  return (
    <ExamLayer title={title} close={ui.billingClose} onClose={onClose}>
      <p data-exam-goal-count className="flex items-center gap-2 text-focus font-bold text-ink">
        <StateMark mark="full" name={ui.examGoalSure} />
        <span dir="ltr">{all.filter((one) => levelOf(progress.get(one.id)) === "sure").length} / {all.length}</span>
      </p>
      <MarkKey marks={(["sure", "learning", "none"] as const).map((level) => ({ mark: MARK[level], name: names[level] }))} />
      <div className="flex flex-col gap-8 pt-4">
        {goal.groups.map((group) => (
          <section key={group.id}>
            <h3 className="text-title font-bold text-ink">{examText(group.name, locale)}</h3>
            <ul>
              {group.points.map((one) => {
                const level = levelOf(progress.get(one.id));
                return (
                  <li key={one.id} data-exam-point={one.id} className="flex min-h-12 items-center gap-3 border-b border-line py-2.5 text-chat text-ink last:border-b-0">
                    <StateMark mark={MARK[level]} name={names[level]} />
                    {examText(one.name, locale)}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <BottomBar>
        {goalUnit(exam).length ? (
          <button type="button" data-exam-goal-start onClick={() => setOpen(true)} className={ACT_BUTTON}>{ui.lessonToQuiz}</button>
        ) : (
          <p className="text-center text-note text-slate-400">{ui.examGoalRest}</p>
        )}
      </BottomBar>
    </ExamLayer>
  );
}
