"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { OneModel } from "@/components/exam/opic/Study";
import { EnterCard, GoRow, INLINE_BUTTON, IconButton, LineIcon, MarkKey, StateMark, type Mark } from "@/components/Controls";
import { SentenceBody } from "@/components/exam/SentenceScreen";
import { Asked, Plain } from "@/components/exam/opic/ExamParts";
import { EXAM_SPEECH, EXAM_VOICE } from "@/components/exam/opic/QuestionScreen";
import { SwapLine } from "@/components/exam/opic/SwapLine";
import { DictNotes } from "@/components/studyMap/DictNotes";
import { TTSButton } from "@/components/TTSButton";
import { openLesson } from "@/lib/appIntents";
import type { UICopy } from "@/lib/copy";
import { examText, type ExamScreen } from "@/lib/exam/kit";
import { gradeRange, isAnswered, type Fix, type Heard, type Reached } from "@/lib/exam/opic/analysis";
import { drillKindOf, questionTopic } from "@/lib/exam/opic/drill";
import { gradeFor, loadStudy, modelFor, scriptsNow } from "@/lib/exam/opic/models";
import { RELEVEL_AFTER, relevelled } from "@/lib/exam/opic/mock";
import type { Kind } from "@/lib/exam/opic/question";
import { playRecording, type Recording } from "@/lib/exam/opic/recorder";
import { loadScripts, saveScripts, withScript } from "@/lib/exam/opic/scripts";
import { changesIn, speechLines } from "@/lib/exam/opic/speech";
import type { Answer, Attempt, Stuck } from "@/lib/exam/opic/store";
import { STEPS, fill, filled, pieces, scriptLines, type MyScript, type Swap } from "@/lib/exam/opic/study";
import { TOPIC_NAME } from "@/lib/exam/opic/survey";
import { fixTag } from "@/lib/exam/opic/tags";

type Locale = ExamScreen["locale"];

/**
 * 결과 — (분석한 것만) 등급 → 발화 분석 → 추천 스크립트 → 문장. 분석하지 않은 답은 질문 · 내 녹음. 어느 쪽이든 그 질문의 모범답안으로 이어진다(models.ts).
 * 총평과 설명 문장은 없고, 고친 곳에는 사전의 이름만 단다(tags.ts).
 * 재는 표시(등급·답한 정도)는 모의고사에만. 발음은 다루지 않는다. 뜻·빠뜨린 것은 분석할 때의 앱 언어 그대로다.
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

function statusName(ui: UICopy, attempt: Attempt, index: number): string {
  const reached = attempt.report?.answers[index]?.reached ?? "none";
  const how = passed(attempt, index);
  return how ? (how === "skipped" ? ui.opicSkippedOne : ui.opicUnseen) : reachedName(ui, reached);
}

function reachedName(ui: UICopy, reached: Reached): string {
  return { full: ui.opicFull, part: ui.opicPart, off: ui.opicOff, none: ui.opicNone }[reached];
}

const MARK: Record<Reached, Mark> = { full: "full", part: "half", off: "off", none: "empty" };

/** 답한 정도의 표시 — 재는 표시라 모의고사에만. */
function markOf(attempt: Attempt, index: number): Mark | null {
  if (!attempt.mock || !attempt.report) return null;
  return passed(attempt, index) ? "empty" : MARK[attempt.report.answers[index]?.reached ?? "none"];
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

/** 전체 문항 — 답한 정도는 표시로, 뜻은 위에 한 번. */
function QuestionRows({ ui, attempt, onOpen }: { ui: UICopy; attempt: Attempt; onOpen: (index: number) => void }) {
  const marks = attempt.answers.map((_, index) => markOf(attempt, index));
  const used = (["full", "part", "off", "none"] as const).filter((one) => marks.includes(MARK[one]));
  return (
    <div data-opic-rows>
      {used.length ? <div className="py-2"><MarkKey marks={used.map((one) => ({ mark: MARK[one], name: reachedName(ui, one) }))} /></div> : null}
      {attempt.answers.map((answer, index) => (
        <GoRow key={answer.question.id} label={`${index + 1}. ${kindName(ui, attempt, index)}`} mark={marks[index] ? <StateMark mark={marks[index]} name={statusName(ui, attempt, index)} /> : undefined} data-opic-row={index + 1} onClick={() => onOpen(index)} />
      ))}
    </div>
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

/** 고친 곳의 이름 — 앱의 문법 항목이면 누를 때 그 한 장이 작은 창으로 열린다. */
function Tag({ id, locale }: { id: string; locale: Locale }) {
  const tag = fixTag(id);
  if (!tag) return null;
  const { key } = tag;
  const name = examText(tag.name, locale);
  const look = "inline-flex min-h-11 items-center gap-1.5 text-note font-semibold";
  if (!key) return <span data-opic-tag={id} className={`${look} text-slate-400`}>{name}</span>;
  return (
    <button type="button" data-opic-tag={id} onClick={() => openLesson({ language: "en", key, above: true, peek: true })} className={`${look} text-info hover:text-white`}>
      <LineIcon name="book" className="size-4" />
      {name}
    </button>
  );
}

/** 고친 말 하나 — 틀린 말은 줄을 긋고 바로 옆에 맞는 말. 앞뒤가 같은 낱말은 그대로 둔다. */
function Fixed({ said, right, better }: { said: string; right: string; better?: boolean }) {
  return (
    <>
      {changesIn(said, right).map((part, index) =>
        part.type === "same" ? (
          <span key={index}>{part.text}</span>
        ) : part.type === "remove" ? (
          <del key={index} className={better ? "text-slate-400 decoration-slate-400" : "text-bad decoration-bad"}>{part.text}</del>
        ) : (
          <ins key={index} className={`font-bold no-underline ${better ? "text-info" : "text-good"}`}>{part.text}</ins>
        ),
      )}
    </>
  );
}

/** 발화 분석 — 내가 말한 글을 문장마다, 고친 곳은 그 자리에서. */
function Speech({ text, fixes, locale }: { text: string; fixes: readonly Fix[]; locale: Locale }) {
  return (
    <section data-opic-speech className="flex flex-col gap-4">
      {speechLines(text, fixes).map((line, index) => (
        <div key={index} data-opic-said>
          <p lang="en" dir="ltr" className="text-title leading-relaxed text-ink">
            {line.parts.map((part, at) => (part.fix ? <Fixed key={at} said={part.text} right={part.fix.right} better={part.fix.better} /> : <span key={at}>{part.text}</span>))}
          </p>
          {line.parts.some((part) => part.fix?.tag) ? (
            <div className="flex flex-wrap gap-x-4">
              {[...new Set(line.parts.flatMap((part) => part.fix?.tag ?? []))].map((id) => <Tag key={id} id={id} locale={locale} />)}
            </div>
          ) : null}
        </div>
      ))}
    </section>
  );
}

/** 이 문항의 모범답안 — 고른 난이도의 등급으로 열린다. 질문에 맞는 스크립트가 없으면 칸도 없다. */
function ModelCard({ ui, attempt, index, onOpen }: { ui: UICopy; attempt: Attempt; index: number; onOpen: (start: OneModel) => void }) {
  const [data, setData] = useState(scriptsNow);
  useEffect(() => {
    if (data) return;
    let gone = false;
    void loadStudy().then((loaded) => {
      if (!gone) setData(loaded);
    });
    return () => {
      gone = true;
    };
  }, [data]);
  const model = data ? modelFor(data.models, attempt.answers[index]!.question.id) : null;
  if (!model) return null;
  const level = attempt.mock && index >= RELEVEL_AFTER ? relevelled(attempt.level, attempt.mock.relevel) : attempt.level;
  const grade = gradeFor(level);
  return <EnterCard title={ui.opicModels} line={shown(model.answers[grade]!.lines[0]!.en)} data-opic-model={model.id} onClick={() => onOpen({ model: model.id, grade })} />;
}

/** 결과 — (분석한 모의고사만) 등급 → 문항 이동 → 내가 말한 글과 고친 곳, 분석하지 않았으면 질문과 내 녹음 → 추천 스크립트 · 모범답안. 읽는 화면이라 맨 아래 버튼이 없다. */
export function ResultScreen({ ui, locale, attempt, index, comparing, locked, onMove, onRetry, onStuck, onAgain, onScript, onModel, onAnalyze, onNext }: { ui: UICopy; locale: Locale; attempt: Attempt; index: number; /** 다시 말한 답을 견주는 중. */ comparing: "busy" | "failed" | "limit" | "paid" | null; /** 다시 말하기는 유료. */ locked: boolean; onMove: (index: number) => void; onRetry: () => void; onStuck: (stuck: Stuck) => void; onAgain: () => void; onScript: () => void; onModel: (start: OneModel) => void; /** 분석하지 않은 한 문제 — 무료면 자물쇠. */ onAnalyze?: () => void; onNext?: () => void }) {
  const answer: Answer = attempt.answers[index]!;
  const { heard, notes, again, stuck: why } = answer;
  const { report } = attempt;
  const count = attempt.answers.length;
  const [list, setList] = useState(false);
  const mark = markOf(attempt, index);
  const spoke = isAnswered(heard);
  const stuck: { id: Stuck; name: string }[] = [
    { id: "heard", name: ui.opicStuckHeard },
    { id: "idea", name: ui.opicStuckIdea },
    { id: "words", name: ui.opicStuckWords },
  ];
  // 막힌 까닭마다 바로 쓸 것이 다르다 — 다 답한 문항에는 묻지 않는다.
  const asks = Boolean(notes) && (!spoke || (mark !== null && mark !== "full"));
  return (
    <div data-opic-result className="flex flex-col gap-6">
      {report ? (
        <section data-opic-range className="flex flex-col gap-1">
          <h2 className="text-note text-slate-400">{ui.opicRange}</h2>
          <p dir="ltr" className="self-start text-grade font-bold leading-none tracking-tight tabular-nums text-ink">{gradeRange(report)}</p>
        </section>
      ) : null}

      {count > 1 ? (
        <section className="border-y border-line">
          <div className="-mx-2.5 flex items-center">
            <IconButton data-opic-prev name="back" label={ui.studyChapterPrev} disabled={index === 0} onClick={() => onMove(index - 1)} />
            {/* 이름을 누르면 전체 문항이 펼쳐진다. */}
            <button type="button" data-opic-list aria-expanded={list} onClick={() => setList(!list)} className="flex min-h-13 min-w-0 flex-1 items-center justify-center gap-2 text-title font-bold text-ink hover:text-white">
              {mark ? <StateMark mark={mark} name={statusName(ui, attempt, index)} /> : null}
              <span className="min-w-0">{`${index + 1}. ${kindName(ui, attempt, index)}`}</span>
              <LineIcon name="down" className={`size-5 text-slate-400 ${list ? "rotate-180" : ""}`} />
            </button>
            <IconButton data-opic-next name="go" label={ui.studyChapterNext} disabled={index === count - 1} onClick={() => onMove(index + 1)} />
          </div>
          {list ? <QuestionRows ui={ui} attempt={attempt} onOpen={(next) => { setList(false); onMove(next); }} /> : null}
        </section>
      ) : null}

      {again || comparing ? <Again ui={ui} answer={answer} comparing={comparing} measured={Boolean(attempt.mock)} onRetry={onRetry} /> : null}

      {notes ? null : <Asked ui={ui} text={answer.question.text} listen={<TTSButton text={answer.question.text} lang={EXAM_SPEECH} voice={EXAM_VOICE} ariaLabel={ui.listen} />} />}
      {spoke && heard ? <Speech text={heard.text} fixes={notes?.fixes ?? []} locale={locale} /> : !notes ? null : <p className="text-chat text-slate-300">{mark ? statusName(ui, attempt, index) : ui.opicNone}</p>}
      {answer.recording ? <PlayMine ui={ui} recording={answer.recording} /> : null}
      {notes?.missing.length ? <Block title={ui.opicMissing}><Lines lines={notes.missing} /></Block> : null}

      {asks ? (
        <Block title={ui.opicStuckAsk}>
          <div role="radiogroup" aria-label={ui.opicStuckAsk}>
            {stuck.map((one) => (
              <button key={one.id} type="button" role="radio" data-opic-stuck={one.id} aria-checked={why === one.id} onClick={() => onStuck(one.id)} className="flex min-h-14 w-full items-center gap-3 border-b border-line text-start text-chat font-semibold text-ink last:border-b-0">
                <span className="min-w-0 flex-1">{one.name}</span>
                {why === one.id ? <LineIcon name="check" className="size-5 text-pick" /> : null}
              </button>
            ))}
          </div>
        </Block>
      ) : null}
      {asks && why === "heard" ? <Asked ui={ui} text={answer.question.text} listen={<TTSButton text={answer.question.text} lang={EXAM_SPEECH} voice={EXAM_VOICE} ariaLabel={ui.listen} />} /> : null}
      {asks && why === "idea" && notes?.ideas.length ? <Block title={ui.opicIdeas}><Lines lines={notes.ideas} /></Block> : null}
      {asks && why === "words" && notes?.starters.length ? <Block title={ui.opicStarters}><Lines lines={notes.starters} /></Block> : null}

      {notes?.script.length ? <EnterCard title={ui.opicPolished} line={shown(notes.script[0]!.en)} data-opic-script onClick={onScript} /> : null}
      <ModelCard key={index} ui={ui} attempt={attempt} index={index} onOpen={onModel} />
      <div>
        {notes ? <GoRow label={ui.opicAgain} locked={locked} data-opic-again onClick={onAgain} /> : onAnalyze ? <GoRow label={ui.opicAnalyze} locked={locked} data-opic-analyze onClick={onAnalyze} /> : null}
        {onNext ? <GoRow label={ui.quizNext} data-opic-continue onClick={onNext} /> : null}
      </div>
    </div>
  );
}

/** 같은 질문에 다시 말한 답 — 처음 답과 견준 것. */
function Again({ ui, answer: { heard, again }, comparing, measured, onRetry }: { ui: UICopy; answer: Answer; comparing: "busy" | "failed" | "limit" | "paid" | null; measured: boolean; onRetry: () => void }) {
  return (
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
  );
}

const shown = (en: string) => fill(en, []);

const keepScript = (script: Omit<MyScript, "at">) => saveScripts(withScript(loadScripts(), { ...script, at: Date.now() }));

/** 추천 스크립트 — 내가 말한 내용을 살려 고친 답. 문장을 누르면 그 문장만, 저장은 제목 옆 책갈피. */
export function ScriptAdvice({ ui, locale, attempt, index, line, onLine, onBack }: { ui: UICopy; locale: Locale; attempt: Attempt; index: number; /** 연 문장. */ line: number | null; onLine: (line: number | null) => void; onBack: () => void }) {
  const answer = attempt.answers[index]!;
  const script = answer.notes?.script ?? [];
  const id = `result-${attempt.id}-${index}`;
  const [saved, setSaved] = useState(() => loadScripts().some((one) => one.id === id));
  const [swaps, setSwaps] = useState<Record<number, readonly (Swap | undefined)[]>>({});
  const said = script.map((one, at) => ({ ...one, en: fill(one.en, swaps[at] ?? []) }));
  const own = Object.values(swaps).some((list) => list.some((swap) => typeof swap === "string" && swap.trim()));
  const when = (step?: number) => (step === undefined || !STEPS[step] ? "" : examText(STEPS[step].when, locale));
  const save = () => {
    const kind = drillKindOf(answer.question.id);
    if (!kind) return;
    const topic = questionTopic(answer.question.id);
    keepScript({ id, kind, ...(topic ? { topic } : {}), question: answer.question.text, lines: scriptLines(said, locale) });
    setSaved(true);
  };
  const open = line === null ? null : script[line];
  if (open && line !== null) {
    return (
      <Plain key={line} title={ui.opicPolished} back={ui.guideClose} inner onBack={() => onLine(null)}>
        <SentenceBody
          key={line}
          ui={ui}
          locale={locale}
          label={when(open.step)}
          top={open.en.includes("{") ? <SwapLine ui={ui} en={open.en} swaps={swaps[line] ?? []} onSwap={(slot, swap) => setSwaps((all) => ({ ...all, [line]: Object.assign([...(all[line] ?? [])], { [slot]: swap }) }))} /> : undefined}
          en={said[line]!.en}
          ko={swaps[line]?.some((swap) => swap !== undefined) ? undefined : open.meaning || undefined}
          own
          place={line}
          count={script.length}
          onMove={onLine}
        />
      </Plain>
    );
  }
  return (
    <Plain
      title={ui.opicPolished}
      back={ui.guideClose}
      inner
      onBack={onBack}
      actions={
        <>
          <TTSButton text={said.map((one) => one.en).join(" ")} lang={EXAM_SPEECH} ariaLabel={ui.listen} />
          <IconButton data-opic-save name="bookmark" filled={saved} label={saved ? ui.opicAdded : ui.opicMakeMine} onClick={() => (saved ? undefined : save())} />
        </>
      }
    >
      <ol data-opic-advice className="flex flex-col gap-5" data-own={own || undefined}>
        {script.map((one, at) => (
          <li key={at} className="flex flex-col">
            <button type="button" data-opic-line={at} onClick={() => onLine(at)} className="flex flex-col gap-1 py-1 text-start hover:text-white">
              {when(one.step) ? <span className="text-note text-slate-400">{when(one.step)}</span> : null}
              <span lang="en" dir="ltr" className="text-title leading-relaxed text-ink">
                {pieces(one.en).map((piece, n) => ("text" in piece ? <span key={n}>{piece.text}</span> : <span key={n} className="border-b-2 border-dashed border-pick">{filled(piece.options, swaps[at]?.[piece.slot])}</span>))}
              </span>
            </button>
            <DictNotes text={said[at]!.en} language="en" locale={locale} />
          </li>
        ))}
      </ol>
    </Plain>
  );
}
