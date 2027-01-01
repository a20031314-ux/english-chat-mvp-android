"use client";

import { useState } from "react";
import { ACT_BUTTON, BottomBar, IconButton, INLINE_BUTTON, LineIcon } from "@/components/Controls";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import type { UICopy } from "@/lib/copy";
import { EXAMS, type ExamId } from "@/lib/exams";
import { canAim, nextGoal, saveGoals, STEPS, type ExamGoal, type LearnGoals } from "@/lib/home/goals";

const CARD = "flex min-h-20 w-full items-center gap-4 rounded-2xl bg-surface-raised px-5 text-start text-title font-bold text-ink hover:bg-white/10";

/**
 * 준비하는 시험과 지금 수준을 고르는 곳 — 처음 한 번, 그 뒤에는 MY 설정의 학습 목표에서 같은 두 화면(onClose가 있으면 설정).
 * 시험이 없으면 한 번 눌러 끝나고, 수준은 건너뛸 수 있다.
 */
export function GoalCheck({ ui, start, onDone, onClose }: { ui: UICopy; start?: LearnGoals | null; onDone: () => void; onClose?: () => void }) {
  const exams = EXAMS.filter((exam) => exam.ready);
  const [picked, setPicked] = useState<ExamId[]>(() => start?.exams.map((one) => one.id) ?? []);
  const [levels, setLevels] = useState<Partial<Record<ExamId, Omit<ExamGoal, "id">>>>(() => Object.fromEntries((start?.exams ?? []).map(({ id, ...level }) => [id, level])));
  const [asking, setAsking] = useState(false);
  const chosen = exams.filter((exam) => picked.includes(exam.id));
  const name = (id: ExamId) => ui[exams.find((exam) => exam.id === id)!.name] as string;
  const finish = (goals: ExamGoal[]) => {
    saveGoals({ exams: goals });
    onDone();
  };
  const ready = chosen.every(({ id }) => levels[id]?.now !== undefined && levels[id]?.goal);
  const pickNow = (id: ExamId, now: string) => {
    const goal = levels[id]?.goal;
    setLevels({ ...levels, [id]: { now, goal: goal && canAim(id, now, goal) ? goal : nextGoal(id, now) } });
  };
  return (
    <FullScreenLayer>
      <div key={asking ? "level" : "exams"} data-goal-check={asking ? "level" : "exams"} className="min-h-0 flex-1 overflow-y-auto bg-canvas pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="-mx-2.5 flex min-h-13 items-center">
            {asking ? <IconButton name="back" label={ui.guideClose} onClick={() => setAsking(false)} /> : onClose ? <IconButton name="close" label={ui.guideClose} onClick={onClose} /> : null}
            {asking && !onClose ? <button type="button" data-goal-skip onClick={() => finish(chosen.map(({ id }) => ({ id })))} className={`ms-auto px-2.5 ${INLINE_BUTTON}`}>{ui.quizSkip}</button> : null}
          </div>
          <h1 className="pb-6 pt-1 text-focus font-bold text-ink">{asking ? ui.goalAskLevel : ui.goalAskExams}</h1>
          {asking ? (
            <div className="flex flex-col gap-8 pb-8">
              {chosen.map(({ id }) => (
                <section key={id} data-goal-exam={id} className="flex flex-col gap-4">
                  <h2 className="text-title font-bold text-ink">{name(id)}</h2>
                  <Pills label={ui.goalNow} group={`${name(id)} ${ui.goalNow}`} value={levels[id]?.now} options={STEPS[id].now.map((value) => ({ value, name: value || ui.opicBefore }))} onPick={(now) => pickNow(id, now)} />
                  <Pills label={ui.goalTarget} group={`${name(id)} ${ui.goalTarget}`} value={levels[id]?.goal} options={STEPS[id].goal.map((value) => ({ value, name: value, off: !canAim(id, levels[id]?.now ?? "", value) }))} onPick={(goal) => setLevels({ ...levels, [id]: { ...levels[id], goal } })} />
                </section>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-3 pb-8">
              {exams.map(({ id }) => {
                const on = picked.includes(id);
                return (
                  <button key={id} type="button" role="checkbox" aria-checked={on} data-goal-pick={id} onClick={() => setPicked(on ? picked.filter((one) => one !== id) : [...picked, id])} className={CARD}>
                    <span className="flex-1">{name(id)}</span>
                    <span aria-hidden className={`grid size-7 place-items-center rounded-lg ${on ? "bg-pick text-canvas" : "bg-white/15"}`}>{on ? <LineIcon name="check" className="size-5" /> : null}</span>
                  </button>
                );
              })}
              <button type="button" data-goal-none onClick={() => finish([])} className={CARD}>
                <span className="flex-1">{ui.goalNone}</span>
                <LineIcon name="go" className="size-6 text-slate-400" />
              </button>
            </div>
          )}
          <BottomBar>
            {asking ? (
              <button type="button" data-goal-start disabled={!ready} onClick={() => finish(chosen.map(({ id }) => ({ id, ...levels[id] })))} className={ACT_BUTTON}>{onClose ? ui.accountSave : ui.packStart}</button>
            ) : (
              <button type="button" data-goal-next disabled={!picked.length} onClick={() => setAsking(true)} className={ACT_BUTTON}>{ui.scriptNext}</button>
            )}
          </BottomBar>
        </div>
      </div>
    </FullScreenLayer>
  );
}

/** 하나 고르기 — 짧은 값이라 줄이 아니라 칸으로. */
function Pills({ label, group, value, options, onPick }: { label: string; group: string; value: string | undefined; options: readonly { value: string; name: string; off?: boolean }[]; onPick: (value: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <p aria-hidden className="text-note font-semibold text-slate-400">{label}</p>
      <div role="radiogroup" aria-label={group} className={`grid gap-2 ${options.length === 4 ? "grid-cols-4" : "grid-cols-3"}`}>
        {options.map((one) => {
          const on = one.value === value;
          return (
            <button key={one.value} type="button" role="radio" aria-checked={on} disabled={one.off} data-goal-value={one.value || "first"} onClick={() => onPick(one.value)} className={`min-h-12 rounded-xl bg-surface-raised px-2 text-chat font-bold ring-2 ring-inset disabled:opacity-40 ${on ? "text-pick ring-pick" : "text-ink ring-transparent hover:bg-white/10"}`}>
              {one.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
