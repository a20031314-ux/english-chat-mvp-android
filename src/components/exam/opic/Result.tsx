"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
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
 * 답안 분석 결과 — 예상 등급(범위)·까닭·다음 등급에 필요한 것 → 문항 줄 → 문항 하나(내 답변 · 판단 · 교정 · 다듬은 답 · 다시 말하기).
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

const TONE: Record<Reached, string> = { full: "text-good", part: "text-warn", off: "text-bad", none: "text-bad" };

/** 모의고사 결과에만. */
export function RangeCard({ ui, attempt, onDrill }: { ui: UICopy; attempt: Attempt; onDrill: (kinds: DrillKind[]) => void }) {
  const report = attempt.report;
  if (!report) return null;
  const skipped = attempt.answers.flatMap((_, index) => (passed(attempt, index) === "skipped" ? [index + 1] : []));
  const weak = weakKinds(attempt);
  return (
    <section data-opic-range className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-body text-slate-300">{ui.opicRange}</h2>
        <p dir="ltr" className="text-heading font-bold tabular-nums text-ink">{gradeRange(report)}</p>
      </div>
      <p dir="auto" className="text-body leading-relaxed text-slate-200">{report.why}</p>
      {skipped.length ? (
        <Block title={ui.opicSkipped}>
          <p data-opic-skipped className="text-body tabular-nums text-ink">{skipped.join(", ")}</p>
        </Block>
      ) : null}
      {report.next.length ? (
        <Block title={ui.opicNextGrade}>
          <Lines lines={report.next} />
        </Block>
      ) : null}
      {weak.length ? (
        <button type="button" data-opic-weak onClick={() => onDrill(weak)} className="flex min-h-12 flex-wrap items-center justify-center gap-x-2 rounded-2xl bg-platinum px-5 py-2 text-chat font-semibold text-canvas hover:bg-platinum-hover">
          <span>{ui.opicDrillWeak}</span>
          <span className="text-note font-normal">{weak.map((kind) => baseKindName(ui, kind)).join(" · ")}</span>
        </button>
      ) : null}
    </section>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-line pt-3 first:border-t-0 first:pt-0">
      <h3 className="text-note font-semibold text-slate-400">{title}</h3>
      {children}
    </div>
  );
}

function Lines({ lines }: { lines: readonly string[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {lines.map((line) => (
        <li key={line} dir="auto" className="text-body leading-relaxed text-ink">
          {line}
        </li>
      ))}
    </ul>
  );
}

export function QuestionRows({ ui, attempt, onOpen }: { ui: UICopy; attempt: Attempt; onOpen: (index: number) => void }) {
  return (
    <ol className="flex flex-col gap-2">
      {attempt.answers.map((answer, index) => {
        const row = attempt.report?.answers[index];
        return (
          <li key={answer.question.id}>
            <button type="button" data-opic-row={index + 1} onClick={() => onOpen(index)} className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-start hover:bg-white/5">
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-chat font-semibold text-ink">
                    {index + 1}. {kindName(ui, attempt, index)}
                  </span>
                  {row && attempt.mock ? <span className={`shrink-0 text-note ${TONE[row.reached]}`}>{statusName(ui, attempt, index, row.reached)}</span> : null}
                </span>
                {row?.first ? (
                  <span dir="auto" className="text-note leading-relaxed text-slate-300">
                    {row.first}
                  </span>
                ) : null}
              </span>
              <span aria-hidden className="text-title text-slate-400 rtl:rotate-180">›</span>
            </button>
          </li>
        );
      })}
    </ol>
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
      className="min-h-11 rounded-full border border-line px-4 text-note text-ink hover:bg-white/5"
    >
      <span aria-hidden>{playing ? "■ " : "▶ "}</span>
      {ui.opicPlayMine}
    </button>
  );
}

function flow(ui: UICopy, heard: Heard): string {
  const base = ui.opicFlowValue.replace("{s}", String(heard.seconds)).replace("{w}", String(heard.words));
  return heard.pauses === null ? base : `${base} · ${ui.opicPauses.replace("{n}", String(heard.pauses))}`;
}

export function QuestionDetail({ ui, attempt, index, comparing, locked, onRetry, onStuck, onAgain }: { ui: UICopy; attempt: Attempt; index: number; /** 다시 말한 답을 견주는 중. */ comparing: "busy" | "failed" | "limit" | "paid" | null; /** 다시 말하기는 유료 — 누르면 요금제 화면. */ locked: boolean; onRetry: () => void; onStuck: (stuck: Stuck) => void; onAgain: () => void }) {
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
  return (
    <div data-opic-detail className="flex flex-col gap-4">
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-start gap-3">
          <p dir="ltr" className="min-w-0 flex-1 text-body leading-relaxed text-slate-200">{answer.question.text}</p>
          <TTSButton text={answer.question.text} lang={EXAM_SPEECH} voice={EXAM_VOICE} ariaLabel={ui.listen} />
        </div>
        {row && measured ? <p className={`text-body font-semibold ${TONE[row.reached]}`}>{statusName(ui, attempt, index, row.reached)}</p> : null}
        {row?.missing.length ? (
          <Block title={ui.opicMissing}>
            <Lines lines={row.missing} />
          </Block>
        ) : null}
        {row?.first ? (
          <Block title={ui.opicFirst}>
            <Lines lines={[row.first]} />
          </Block>
        ) : null}
        {asks ? (
          <Block title={ui.opicStuckAsk}>
            <div className="flex flex-wrap gap-2">
              {stuck.map((one) => (
                <button key={one.id} type="button" data-opic-stuck={one.id} aria-pressed={answer.stuck === one.id} onClick={() => onStuck(one.id)} className={`min-h-11 rounded-full border px-4 text-note ${answer.stuck === one.id ? "border-platinum bg-platinum text-canvas" : "border-line text-ink hover:bg-white/5"}`}>
                  {one.name}
                </button>
              ))}
            </div>
          </Block>
        ) : null}
        {asks && answer.stuck === "idea" && notes?.ideas.length ? (
          <Block title={ui.opicIdeas}>
            <Lines lines={notes.ideas} />
          </Block>
        ) : null}
        {asks && answer.stuck === "words" && notes?.starters.length ? (
          <Block title={ui.opicStarters}>
            <Lines lines={notes.starters} />
          </Block>
        ) : null}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-chat font-semibold text-ink">{ui.opicMyAnswer}</h2>
          {answer.recording ? <PlayMine ui={ui} recording={answer.recording} /> : null}
        </div>
        {heard?.text ? <p dir="ltr" data-opic-said className="text-body leading-relaxed text-ink">{heard.text}</p> : null}
        {spoke && heard && measured ? <Block title={ui.opicFlow}><p className="text-body tabular-nums text-ink">{flow(ui, heard)}</p></Block> : null}
        {row?.good && measured ? <Block title={ui.opicGood}><Lines lines={[row.good]} /></Block> : null}
        {row?.tense ? <Block title={ui.opicTense}><Lines lines={[row.tense]} /></Block> : null}
        {row?.linking ? <Block title={ui.opicLinking}><Lines lines={[row.linking]} /></Block> : null}
      </section>

      {notes?.fixes.length ? (
        <section data-opic-fixes className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <h2 className="text-chat font-semibold text-ink">{ui.opicFixes}</h2>
          <ul className="flex flex-col gap-3">
            {notes.fixes.map((fix) => (
              <li key={fix.said} className="flex flex-col gap-1 border-t border-line pt-3 text-body leading-relaxed">
                <SaidWithMistakes said={fix.said} right={fix.right} className="text-slate-300" />
                <RightWithChanges said={fix.said} right={fix.right} className="text-ink" />
                {fix.why ? <span dir="auto" className="text-note text-slate-400">{fix.why}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {notes?.polished ? (
        <section data-opic-polished className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-chat font-semibold text-ink">{ui.opicPolished}</h2>
            <TTSButton text={notes.polished} lang={EXAM_SPEECH} ariaLabel={ui.listen} />
          </div>
          <p dir="ltr" className="text-body leading-relaxed text-ink">{notes.polished}</p>
        </section>
      ) : null}

      {again || comparing ? (
        <section data-opic-again-result className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-chat font-semibold text-ink">{ui.opicAgain}</h2>
            {again?.recording ? <PlayMine ui={ui} recording={again.recording} /> : null}
          </div>
          {comparing ? (
            <>
              <p role="status" className="text-body text-slate-300">{comparing === "busy" ? ui.opicAnalyzing : comparing === "limit" ? ui.opicLimit : comparing === "paid" ? ui.opicLeft.replace("{n}", "0") : ui.opicFailed}</p>
              {comparing === "failed" ? (
                <button type="button" onClick={onRetry} className="min-h-11 self-start rounded-full border border-line px-4 text-note text-ink hover:bg-white/5">
                  {ui.opicRetry}
                </button>
              ) : null}
            </>
          ) : again && heard ? (
            <>
              {measured ? <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body tabular-nums">
                <dt className="text-slate-400">{ui.opicBefore}</dt>
                <dd className="text-ink">{flow(ui, heard)}</dd>
                <dt className="text-slate-400">{ui.opicAfter}</dt>
                <dd className="text-ink">{flow(ui, again.heard)}</dd>
              </dl> : null}
              {again.heard.text ? <p dir="ltr" className="text-body leading-relaxed text-ink">{again.heard.text}</p> : null}
              {again.notes?.better.length ? <Block title={ui.opicBetter}><Lines lines={again.notes.better} /></Block> : null}
              {again.notes?.still.length ? <Block title={ui.opicStill}><Lines lines={again.notes.still} /></Block> : null}
            </>
          ) : null}
        </section>
      ) : null}

      <button type="button" data-opic-again disabled={comparing === "busy"} onClick={onAgain} className="min-h-12 rounded-full bg-platinum px-5 text-chat font-semibold text-canvas hover:bg-platinum-hover disabled:opacity-60">
        {locked ? <span aria-hidden>🔒 </span> : null}
        {ui.opicAgain}
      </button>
    </div>
  );
}
