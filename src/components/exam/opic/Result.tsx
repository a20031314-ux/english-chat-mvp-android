"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ACT_BUTTON, BottomBar, CALL_BUTTON, GoRow, INLINE_BUTTON, LineIcon, MarkKey, StateMark, ViewTabs, type Mark } from "@/components/Controls";
import { Asked } from "@/components/exam/opic/ExamParts";
import { EXAM_SPEECH, EXAM_VOICE } from "@/components/exam/opic/QuestionScreen";
import { RightWithChanges, SaidWithMistakes } from "@/components/RoleplayReview";
import { TTSButton } from "@/components/TTSButton";
import type { UICopy } from "@/lib/copy";
import { gradeRange, isAnswered, type Heard, type Reached } from "@/lib/exam/opic/analysis";
import type { Kind } from "@/lib/exam/opic/question";
import { questionTopic, weakKinds, type DrillKind } from "@/lib/exam/opic/drill";
import { playRecording, type Recording } from "@/lib/exam/opic/recorder";
import type { Answer, Attempt, Stuck } from "@/lib/exam/opic/store";
import { TOPIC_NAME } from "@/lib/exam/opic/survey";

/**
 * 답안 분석 결과 — 예상 등급·까닭 → 다음 등급에 필요한 것 → 다시 볼 문항 → 나머지 문항은 한 줄 안에.
 * 문항 하나는 [고칠 문장 | 다듬은 답 | 내 답변] 보기 셋, 맨 아래 할 일은 다시 말하기 하나(hub/app/DESIGN.md "결과·분석 화면").
 * 재는 표시(등급·답한 정도·말한 시간·잘한 것)는 모의고사 결과에만 — 연습에는 고칠 것과 쓸 말만 보인다.
 * 발음은 다루지 않는다. 분석에 쓴 글은 분석할 때의 앱 언어 그대로다.
 */

export function kindName(ui: UICopy, attempt: Attempt, index: number): string {
  const { id, kind } = attempt.answers[index]!.question;
  const topic = questionTopic(id);
  const name = topic ? TOPIC_NAME[topic] : undefined;
  return name ? `${baseKindName(ui, kind)} · ${ui[name] as string}` : baseKindName(ui, kind);
}

export function baseKindName(ui: UICopy, kind: Kind): string {
  const names: Record<Kind, string> = {
    describe: ui.topicDescribing,
    past: ui.opicPast,
    compare: ui.opicCompare,
    solve: ui.opicSolve,
    intro: ui.opicIntro,
    routine: ui.opicRoutine,
    ask: ui.opicAsk,
    issue: ui.opicIssue,
  };
  return names[kind];
}

/** 모의고사에서 답 없이 지나간 문항 — 넘겼는지, 시간이 끝나 못 왔는지. */
function passed(attempt: Attempt, index: number): "skipped" | "unseen" | null {
  const answer = attempt.answers[index]!;
  if (!attempt.mock || isAnswered(answer.heard)) return null;
  return answer.reached ? "skipped" : "unseen";
}

function statusName(ui: UICopy, attempt: Attempt, index: number, reached: Reached): string {
  const how = passed(attempt, index);
  return how ? (how === "skipped" ? ui.opicSkippedOne : ui.opicUnseen) : reachedName(ui, reached);
}

function reachedName(ui: UICopy, reached: Reached): string {
  return { full: ui.opicFull, part: ui.opicPart, off: ui.opicOff, none: ui.opicNone }[reached];
}

const MARK: Record<Reached, Mark> = { full: "full", part: "half", off: "off", none: "empty" };

const TONE: Record<Reached, string> = { full: "text-good", part: "text-warn", off: "text-bad", none: "text-bad" };

/** 모의고사 결과에만 — 등급 하나를 가장 크게, 그다음 고칠 것. */
export function RangeCard({ ui, attempt }: { ui: UICopy; attempt: Attempt }) {
  const report = attempt.report;
  if (!report) return null;
  const [first, ...more] = report.next;
  return (
    <section data-opic-range className="flex flex-col gap-8 pt-2">
      <div className="flex flex-col gap-2">
        <h2 className="text-note text-slate-400">{ui.opicRange}</h2>
        <p dir="ltr" className="self-start text-grade font-bold leading-none tracking-tight tabular-nums text-ink">{gradeRange(report)}</p>
        <p dir="auto" className="text-chat leading-relaxed text-slate-300">{report.why}</p>
      </div>
      {first ? (
        <div className="flex flex-col gap-2">
          <h2 className="text-title font-bold text-ink">{ui.opicNextGrade}</h2>
          <p dir="auto" className="text-title leading-relaxed text-ink">{first}</p>
          {more.map((line) => <p key={line} dir="auto" className="text-chat leading-relaxed text-slate-300">{line}</p>)}
        </div>
      ) : null}
    </section>
  );
}

/** 모의고사 결과의 할 일 하나 — 약한 유형이 없으면 없다. */
export function WeakButton({ ui, attempt, onDrill }: { ui: UICopy; attempt: Attempt; onDrill: (kinds: DrillKind[]) => void }) {
  const weak = weakKinds(attempt);
  if (!attempt.report || !weak.length) return null;
  return (
    <BottomBar>
      <button type="button" data-opic-weak onClick={() => onDrill(weak)} className={ACT_BUTTON}>{ui.opicDrillWeak}</button>
    </BottomBar>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-note text-slate-400">{title}</h3>
      {children}
    </div>
  );
}

function Lines({ lines }: { lines: readonly string[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {lines.map((line) => (
        <li key={line} dir="auto" className="text-chat leading-relaxed text-ink">
          {line}
        </li>
      ))}
    </ul>
  );
}

/** 문항 줄 — 모의고사는 다 답하지 못한 문항만 먼저, 나머지는 "모든 문항 보기"를 누르면. 연습은 모두. */
export function QuestionRows({ ui, attempt, onOpen }: { ui: UICopy; attempt: Attempt; onOpen: (index: number) => void }) {
  const [all, setAll] = useState(false);
  const indexes = attempt.answers.map((_, index) => index);
  const report = attempt.report;
  const again = attempt.mock && report ? indexes.filter((index) => passed(attempt, index) || report.answers[index]?.reached !== "full") : [];
  const short = again.length > 0 && again.length < indexes.length && !all;
  const rows = again.length && !all ? again : indexes;
  // 재는 표시는 모의고사에만 — 연습 목록에는 표시가 없다.
  const markOf = (index: number): Mark | null => (attempt.mock && report ? (passed(attempt, index) ? "empty" : MARK[report.answers[index]?.reached ?? "none"]) : null);
  const used = (["full", "part", "off", "none"] as const).filter((one) => rows.some((index) => markOf(index) === MARK[one]));
  return (
    <section>
      {again.length && !all ? <h2 className="text-title font-bold text-ink">{ui.quizReviewTitle}</h2> : null}
      {used.length ? <div className="py-2"><MarkKey marks={used.map((one) => ({ mark: MARK[one], name: reachedName(ui, one) }))} /></div> : null}
      {rows.map((index) => (
        <GoRow key={attempt.answers[index]!.question.id} label={`${index + 1}. ${kindName(ui, attempt, index)}`} mark={markOf(index) ? <StateMark mark={markOf(index)!} name={statusName(ui, attempt, index, report!.answers[index]?.reached ?? "none")} /> : undefined} data-opic-row={index + 1} onClick={() => onOpen(index)} />
      ))}
      {short ? <GoRow label={ui.opicAllQuestions} data-opic-all onClick={() => setAll(true)} /> : null}
    </section>
  );
}

export function PlayMine({ ui, recording }: { ui: UICopy; recording: Recording }) {
  const [playing, setPlaying] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  return (
    <button
      type="button"
      aria-pressed={playing}
      onClick={() => {
        if (playing) return stop.current?.();
        setPlaying(true);
        stop.current = playRecording(recording, () => setPlaying(false));
      }}
      className={`self-start ${INLINE_BUTTON} aria-pressed:text-pick`}
    >
      {ui.opicPlayMine}
    </button>
  );
}

function flow(ui: UICopy, heard: Heard): string {
  const base = ui.opicFlowValue.replace("{s}", String(heard.seconds)).replace("{w}", String(heard.words));
  return heard.pauses === null ? base : `${base} · ${ui.opicPauses.replace("{n}", String(heard.pauses))}`;
}

type View = "fixes" | "polished" | "mine";

export function QuestionDetail({ ui, attempt, index, comparing, locked, onRetry, onStuck, onAgain, children }: { ui: UICopy; attempt: Attempt; index: number; /** 다시 말한 답을 견주는 중. */ comparing: "busy" | "failed" | "limit" | "paid" | null; /** 다시 말하기는 유료 — 버튼이 요금제 보기가 된다. */ locked: boolean; onRetry: () => void; onStuck: (stuck: Stuck) => void; onAgain: () => void; /** 할 일 버튼 위의 줄(이어서 하기·삭제). */ children?: ReactNode }) {
  const answer: Answer = attempt.answers[index]!;
  const row = attempt.report?.answers[index];
  const { heard, notes, again } = answer;
  const measured = Boolean(attempt.mock);
  const spoke = isAnswered(heard);
  const stuck: { id: Stuck; name: string }[] = [
    { id: "heard", name: ui.opicStuckHeard },
    { id: "idea", name: ui.opicStuckIdea },
    { id: "words", name: ui.opicStuckWords },
  ];
  // 막힌 까닭마다 바로 쓸 것이 다르다 — 까닭을 고르면 그것만, 답이 짧지 않았으면 묻지 않는다.
  const asks = row && row.reached !== "full";
  const [firstFix, ...moreFixes] = notes?.fixes ?? [];
  const tabs: { id: View; name: string }[] = [
    ...(firstFix ? [{ id: "fixes" as const, name: ui.opicFixes }] : []),
    ...(notes?.polished ? [{ id: "polished" as const, name: ui.opicPolished }] : []),
    { id: "mine", name: ui.opicMyAnswer },
  ];
  const [picked, setPicked] = useState<View | null>(null);
  const view = tabs.some((tab) => tab.id === picked) ? picked : tabs[0]!.id;
  return (
    <>
      <div data-opic-detail className="flex flex-col gap-6">
        {again || comparing ? (
          <section data-opic-again-result className="flex flex-col gap-2 rounded-2xl bg-surface-raised p-4">
            <h2 className="text-title font-bold text-ink">{ui.opicAgain}</h2>
            {comparing ? (
              <>
                <p role="status" className="text-chat text-slate-300">{comparing === "busy" ? ui.opicAnalyzing : comparing === "limit" ? ui.opicLimit : comparing === "paid" ? ui.opicLeft.replace("{n}", "0") : ui.opicFailed}</p>
                {comparing === "failed" ? <button type="button" onClick={onRetry} className={INLINE_BUTTON}>{ui.opicRetry}</button> : null}
              </>
            ) : again && heard ? (
              <>
                {again.heard.text ? <p dir="ltr" className="text-chat leading-relaxed text-ink">{again.heard.text}</p> : null}
                {again.recording ? <PlayMine ui={ui} recording={again.recording} /> : null}
                {measured ? (
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-chat tabular-nums">
                    <dt className="text-slate-400">{ui.opicBefore}</dt>
                    <dd className="text-ink">{flow(ui, heard)}</dd>
                    <dt className="text-slate-400">{ui.opicAfter}</dt>
                    <dd className="text-ink">{flow(ui, again.heard)}</dd>
                  </dl>
                ) : null}
                {again.notes?.better.length ? <Block title={ui.opicBetter}><Lines lines={again.notes.better} /></Block> : null}
                {again.notes?.still.length ? <Block title={ui.opicStill}><Lines lines={again.notes.still} /></Block> : null}
              </>
            ) : null}
          </section>
        ) : null}

        {tabs.length > 1 ? <ViewTabs mark="opic-view" label={ui.opicAnalyze} value={view!} tabs={tabs} onPick={setPicked} /> : null}

        {view === "fixes" && firstFix ? (
          <section data-opic-fixes className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <SaidWithMistakes said={firstFix.said} right={firstFix.right} className="text-chat leading-relaxed text-slate-400" />
              <RightWithChanges said={firstFix.said} right={firstFix.right} className="text-focus font-bold leading-snug text-ink" />
              {firstFix.why ? <span dir="auto" className="text-chat leading-relaxed text-slate-300">{firstFix.why}</span> : null}
              <TTSButton text={firstFix.right} lang={EXAM_SPEECH} ariaLabel={ui.listen} className="-ms-2.5" />
            </div>
            {moreFixes.length ? (
              <ul>
                {moreFixes.map((fix) => (
                  <li key={fix.said} className="flex flex-col gap-1 border-t border-line py-4 text-chat leading-relaxed">
                    <SaidWithMistakes said={fix.said} right={fix.right} className="text-slate-400" />
                    <RightWithChanges said={fix.said} right={fix.right} className="text-ink" />
                    {fix.why ? <span dir="auto" className="text-note text-slate-400">{fix.why}</span> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        {view === "polished" && notes?.polished ? (
          <section data-opic-polished className="flex flex-col gap-2">
            <TTSButton text={notes.polished} lang={EXAM_SPEECH} ariaLabel={ui.listen} className="-ms-2.5" />
            <p dir="ltr" className="text-title leading-relaxed text-ink">{notes.polished}</p>
          </section>
        ) : null}

        {view === "mine" ? (
          <section className="flex flex-col gap-6">
            <Asked ui={ui} text={answer.question.text} listen={<TTSButton text={answer.question.text} lang={EXAM_SPEECH} voice={EXAM_VOICE} ariaLabel={ui.listen} />} />
            <div className="flex flex-col gap-2">
              {row && measured ? <p className={`text-chat font-semibold ${TONE[row.reached]}`}>{statusName(ui, attempt, index, row.reached)}</p> : null}
              {heard?.text ? <p dir="ltr" data-opic-said className="text-title leading-relaxed text-ink">{heard.text}</p> : null}
              {answer.recording ? <PlayMine ui={ui} recording={answer.recording} /> : null}
            </div>
            {row?.missing.length ? <Block title={ui.opicMissing}><Lines lines={row.missing} /></Block> : null}
            {row?.first ? <Block title={ui.opicFirst}><Lines lines={[row.first]} /></Block> : null}
            {asks ? (
              <Block title={ui.opicStuckAsk}>
                <div role="radiogroup" aria-label={ui.opicStuckAsk}>
                  {stuck.map((one) => (
                    <button key={one.id} type="button" role="radio" data-opic-stuck={one.id} aria-checked={answer.stuck === one.id} onClick={() => onStuck(one.id)} className="flex min-h-14 w-full items-center gap-3 border-b border-line text-start text-chat font-semibold text-ink last:border-b-0">
                      <span className="min-w-0 flex-1">{one.name}</span>
                      {answer.stuck === one.id ? <LineIcon name="check" className="size-5 text-pick" /> : null}
                    </button>
                  ))}
                </div>
              </Block>
            ) : null}
            {asks && answer.stuck === "idea" && notes?.ideas.length ? <Block title={ui.opicIdeas}><Lines lines={notes.ideas} /></Block> : null}
            {asks && answer.stuck === "words" && notes?.starters.length ? <Block title={ui.opicStarters}><Lines lines={notes.starters} /></Block> : null}
            {spoke && heard && measured ? <Block title={ui.opicFlow}><p className="text-chat tabular-nums text-ink">{flow(ui, heard)}</p></Block> : null}
            {row?.good && measured ? <Block title={ui.opicGood}><Lines lines={[row.good]} /></Block> : null}
            {row?.tense ? <Block title={ui.opicTense}><Lines lines={[row.tense]} /></Block> : null}
            {row?.linking ? <Block title={ui.opicLinking}><Lines lines={[row.linking]} /></Block> : null}
          </section>
        ) : null}
      </div>
      {children}
      <BottomBar>
        <button type="button" data-opic-again disabled={comparing === "busy"} onClick={onAgain} className={locked ? ACT_BUTTON : CALL_BUTTON}>{locked ? ui.opicPlans : ui.opicAgain}</button>
      </BottomBar>
    </>
  );
}
