"use client";

import { useEffect, useState } from "react";
import { ACT_BUTTON, BottomBar, GoRow } from "@/components/Controls";
import { Choice, CloseButton, ExamFrame, NextButton } from "@/components/exam/opic/ExamParts";
import { EXAM_SPEECH, EXAM_VOICE } from "@/components/exam/opic/QuestionScreen";
import type { UICopy } from "@/lib/copy";
import type { Relevel } from "@/lib/exam/opic/mock";
import { MOCK_SETS } from "@/lib/exam/opic/sets";
import { purchasesAvailable } from "@/lib/platform";
import { groupsOn, PICKS_NEEDED, SURVEY, pageDone, pickedOn, toggled } from "@/lib/exam/opic/survey";
import { playTts, stopTts } from "@/lib/ttsPlayer";

/** 40분 모의고사에만 있는 화면 — 회차 고르기 · 배경 설문 · 시작 안내 · 7번 뒤 난이도 다시 고르기 · 안내 음성. */

/** 내 설문으로 뽑는 시험이 첫 줄, 그 아래 정해진 회차. 아래 버튼은 아직 안 푼 첫 회차. 무료는 앞의 FREE_SETS회까지(사용자 2027-01-01), 나머지는 자물쇠 → 요금제 창. 요금제를 팔지 않는 앱(platform.ts)에는 열리지 않는 줄이 없다. */
export const FREE_SETS = 3;
export function SetsScreen({ ui, done, dayOf, paid, onPlans, onSet, onSurvey }: { ui: UICopy; done: readonly number[]; /** 그 회차를 마지막으로 푼 날. */ dayOf: (set: number) => string; paid: boolean; onPlans: () => void; onSet: (set: number) => void; onSurvey: () => void }) {
  const locked = (set: number) => !paid && set > FREE_SETS;
  const sells = purchasesAvailable();
  const sets = MOCK_SETS.map((_, at) => at + 1).filter((set) => sells || !locked(set));
  const next = sets.find((set) => !done.includes(set) && !locked(set));
  return (
    <>
      {paid || sells ? <GoRow data-opic-own label={ui.opicOwnSurvey} locked={!paid} onClick={paid ? onSurvey : onPlans} /> : null}
      <div className={paid || sells ? "mt-8" : ""}>
        {sets.map((set) => <GoRow key={set} data-opic-set={set} label={ui.opicSet.replace("{n}", String(set))} learned={done.includes(set) ? ui.learnedMark : undefined} day={dayOf(set)} locked={locked(set)} onClick={() => (locked(set) ? onPlans() : onSet(set))} />)}
      </div>
      {next ? (
        <BottomBar>
          <button type="button" data-opic-next-set onClick={() => onSet(next)} className={ACT_BUTTON}>{ui.opicSetStart.replace("{n}", String(next))}</button>
        </BottomBar>
      ) : null}
    </>
  );
}

export function SurveyScreen({ ui, start, onDone, onClose }: { ui: UICopy; /** 지난번에 고른 것. */ start: readonly string[]; onDone: (picks: string[]) => void; onClose: () => void }) {
  const [page, setPage] = useState(0);
  const [picks, setPicks] = useState<string[]>([...start]);
  const last = page === SURVEY.length - 1;
  return (
    <ExamFrame
      key={page}
      title="Background Survey"
      right={<CloseButton label={ui.guideClose} onClick={onClose} />}
      progress={(page + 1) / SURVEY.length}
      footer={
        <>
          {last ? <p className="me-auto text-body font-semibold tabular-nums">{ui.opicPicked.replace("{n}", String(pickedOn(page, picks))).replace("{m}", String(PICKS_NEEDED))}</p> : null}
          <NextButton disabled={!pageDone(page, picks)} onClick={() => (last ? onDone(picks) : setPage(page + 1))} />
        </>
      }
    >
      {groupsOn(page, picks).map((group) => (
        <section key={group.id} role={group.least ? "group" : "radiogroup"} aria-labelledby={`survey-${group.id}`} className="flex flex-col gap-2.5">
          <h2 id={`survey-${group.id}`} className="flex items-baseline justify-between gap-3 text-title font-bold">
            {ui[group.title] as string}
            {group.least ? <span className="shrink-0 text-body font-normal">{ui.opicAtLeast.replace("{n}", String(group.least))}</span> : null}
          </h2>
          <div className={group.least ? "grid grid-cols-2 gap-2" : "flex flex-col gap-2.5"}>
            {group.options.map((option) => (
              <Choice key={option.id} id={option.id} many={Boolean(group.least)} on={picks.includes(option.id)} onPick={() => setPicks(toggled(group, option.id, picks))}>
                {ui[option.name] as string}
              </Choice>
            ))}
          </div>
        </section>
      ))}
    </ExamFrame>
  );
}

export function BeginScreen({ ui, busy, onStart, onClose }: { ui: UICopy; busy: boolean; onStart: () => void; onClose: () => void }) {
  return (
    <ExamFrame title={ui.examMock} right={<CloseButton label={ui.guideClose} onClick={onClose} />} footer={<NextButton label={ui.opicBeginStart} disabled={busy} onClick={onStart} />}>
      <Announce text="You are now ready to begin the test. Listen to each question carefully, and answer in as much detail as you can. Good luck." />
      <h2 className="text-heading font-bold">{ui.opicBegin}</h2>
      <ol className="flex flex-col gap-3 rounded-xl border border-exam-line bg-exam-paper p-4 text-chat">
        {[ui.opicBeginPlay, ui.opicBeginRecord, ui.opicBeginNext, ui.opicBeginTime].map((line, at) => (
          <li key={line} className="flex gap-2.5">
            <span className="font-bold tabular-nums">{at + 1}.</span>
            <span>{line}</span>
          </li>
        ))}
      </ol>
    </ExamFrame>
  );
}

export function RelevelScreen({ ui, onPick, onClose }: { ui: UICopy; onPick: (change: Relevel) => void; onClose: () => void }) {
  const [change, setChange] = useState<Relevel | null>(null);
  const options: { value: Relevel; name: string }[] = [
    { value: -1, name: ui.opicRelevelEasier },
    { value: 0, name: ui.opicRelevelSame },
    { value: 1, name: ui.opicRelevelHarder },
  ];
  return (
    <ExamFrame title="Self Assessment" right={<CloseButton label={ui.opicQuit} onClick={onClose} />} footer={<NextButton disabled={change === null} onClick={() => change !== null && onPick(change)} />}>
      <h2 id="opic-relevel" className="text-heading font-bold">{ui.opicRelevel}</h2>
      <div role="radiogroup" aria-labelledby="opic-relevel" className="flex flex-col gap-2.5">
        {options.map((option) => (
          <Choice key={option.value} id={`relevel${option.value}`} on={change === option.value} onPick={() => setChange(option.value)}>
            {option.name}
          </Choice>
        ))}
      </div>
    </ExamFrame>
  );
}

/** 화면이 뜰 때 한 번 나오는 안내 음성. 화면을 나가면 멈춘다. */
export function Announce({ text }: { text: string }) {
  useEffect(() => {
    void playTts(text, EXAM_SPEECH, EXAM_VOICE).catch(() => undefined);
    return () => stopTts();
  }, [text]);
  return null;
}
