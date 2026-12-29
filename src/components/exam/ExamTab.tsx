"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { TabTitle } from "@/components/TabIcons";
import { OpicExam } from "@/components/exam/opic/OpicExam";
import type { UICopy } from "@/lib/copy";
import { EXAMS, type ExamId } from "@/lib/exams";
import { upcomingShown } from "@/lib/platform";

const noSubscribe = () => () => {};

/**
 * 시험 탭 — 시험마다 한 칸(목록·이름·열림은 lib/exams.ts). 열린 시험을 누르면 그 시험 화면이 전체 화면으로 뜬다.
 * 이 탭과 시험 화면에는 광고를 두지 않는다.
 */

/** 시험 → 화면. 시험을 열 때 여기 한 줄을 더하고 exams.ts의 ready를 켠다. */
const SCREENS: Partial<Record<ExamId, (props: { ui: UICopy; locale: string; onClose: () => void }) => ReactNode>> = {
  opic: OpicExam,
};

export function ExamTab({ ui, locale }: { ui: UICopy; locale: string }) {
  const [open, setOpen] = useState<ExamId | null>(null);
  const upcoming = useSyncExternalStore(noSubscribe, upcomingShown, () => true);
  const Screen = open ? SCREENS[open] : undefined;
  return (
    <div className="tb-panel flex h-full min-h-0 flex-col overflow-hidden rounded-2xl">
      <header className="flex shrink-0 items-center border-b border-line px-4 py-3">
        <TabTitle tab="exam" label={ui.examTitle} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex max-w-2xl flex-col gap-3">
          {EXAMS.filter((exam) => exam.ready || upcoming).map((exam) => {
            const ready = exam.ready && Boolean(SCREENS[exam.id]);
            return (
              <button
                key={exam.id}
                type="button"
                data-exam={exam.id}
                disabled={!ready}
                onClick={() => setOpen(exam.id)}
                className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-start ${ready ? "hover:bg-white/5" : ""}`}
              >
                <span className={`min-w-0 flex-1 truncate text-title font-semibold ${ready ? "text-ink" : "text-slate-400"}`}>{ui[exam.name] as string}</span>
                {ready ? (
                  <span aria-hidden className="text-title text-slate-400 rtl:rotate-180">›</span>
                ) : (
                  <span className="shrink-0 rounded-full border border-line px-2.5 py-1 text-caption text-slate-400">{ui.examSoon}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {Screen ? <Screen ui={ui} locale={locale} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}
