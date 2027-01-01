"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { GoRow, IconButton, INLINE_BUTTON, ViewTabs } from "@/components/Controls";
import { DictNotes } from "@/components/studyMap/DictNotes";
import { Asked, Plain } from "@/components/exam/opic/ExamParts";
import { EXAM_SPEECH, EXAM_VOICE } from "@/components/exam/opic/QuestionScreen";
import { baseKindName } from "@/components/exam/opic/Result";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { Attempt } from "@/components/speech/Attempt";
import { LineGrade, useHearing } from "@/components/studyMap/LineParts";
import { TTSButton } from "@/components/TTSButton";
import { useEnglishAnalysisOptional } from "@/contexts/EnglishAnalysisContext";
import { usePremium } from "@/contexts/PremiumContext";
import type { UICopy } from "@/lib/copy";
import { examText, type ExamScreen } from "@/lib/exam/kit";
import { DRILL_KINDS, type DrillKind } from "@/lib/exam/opic/drill";
import { onExamRecords } from "@/lib/exam/marks";
import { loadScripts, saveScripts, withScript } from "@/lib/exam/opic/scripts";
import { ASKS_TITLE, PARTS, STEPS, STUCK_STEPS, attached, fill, filled, framesFor, pieces, placesOf, situationOf, wordsIn, type Frame, type Model, type MyScript, type Pair, type ScriptLine, type Situation as SituationInfo, type Study as StudyData, type StudyKind, type Swap } from "@/lib/exam/opic/study";
import { TOPIC_NAME } from "@/lib/exam/opic/survey";
import { compareToTarget } from "@/lib/roleplay/practice";
import { sayLine } from "@/lib/speech/sayLine";
import { translateUtterance } from "@/lib/translateUtterance";
import { stopTts } from "@/lib/ttsPlayer";

/**
 * 스크립트 공부(무료) — 유형 → 스크립트 전체 → 문장 하나(해석·분석·따라 말하기·그 상황에 쓰는 다른 문장). 거기서 만든 내 스크립트도 같은 화면.
 * 한국어 뜻은 앱 언어가 한국어일 때만 보인다(자료가 영어와 한국어로만 있다). 광고는 없다.
 */

type Group = { by: "kind"; kind: StudyKind } | { by: "topic"; topic: string };
type At = { at: "home" } | ({ at: "list" } & Group) | { at: "model"; model: Model; back: At; line?: number } | { at: "script"; id: string; back: At | null; line?: number };
type Swaps = readonly (Swap | undefined)[];
const swapKey = (model: Model, grade: number, line: number) => `${model.id}:${grade}:${line}`;

/** 스크립트 자료 — 답은 시험에 자주 나오는 상황부터. */
type Loaded = StudyData & { /** 먼저 볼 것. */ first: Model[] };
let bundled: Loaded | null = null;
const FIRST_SHOWN = 5;

const topicName = (ui: UICopy, topic?: string) => (topic && TOPIC_NAME[topic] ? (ui[TOPIC_NAME[topic]!] as string) : "");
/** 들어가는 줄 — 상자 없이, 줄 사이에 가는 선. */
const rows = "flex flex-col divide-y divide-line";
const rowClass = "flex min-h-14 w-full items-center gap-3 px-1 py-3 text-start text-ink hover:bg-white/5";
/** 화면의 할 일 하나. */
const main = "min-h-12 rounded-full bg-platinum px-5 text-chat font-semibold text-canvas hover:bg-platinum-hover disabled:opacity-50";
/** 그 자리의 동작. */
const act = "min-h-11 rounded-lg px-1 text-note font-semibold text-info hover:bg-white/5 disabled:opacity-60";
const heading = "text-title font-semibold text-ink";
const More = () => <span aria-hidden className="shrink-0 text-title text-slate-400 rtl:rotate-180">›</span>;

export function Study({ ui, locale, onClose, start }: ExamScreen & { start?: DrillKind | "mine" | { script: string } }) {
  /** MY에서 내 스크립트만 보러 왔나. */
  const mine = start === "mine";
  const first: At = typeof start === "object" ? { at: "script", id: start.script, back: null } : start && start !== "mine" ? { at: "list", by: "kind", kind: start } : { at: "home" };
  const [at, setAt] = useState<At>(first);
  const [data, setData] = useState(bundled);
  const [scripts, setScripts] = useState<MyScript[]>(loadScripts);
  const [swaps, setSwaps] = useState<Record<string, Swaps>>({});
  /** 고른 등급(0 IM2 · 1 IH · 2 AL) — 어느 스크립트를 열어도 그 등급으로. */
  const [grade, setGrade] = useState(0);
  const [by, setBy] = useState<Group["by"]>("kind");
  const [every, setEvery] = useState(false);
  useEffect(() => {
    if (data) return;
    let gone = false;
    void Promise.all([import("@/lib/exam/opic/study.json"), import("@/lib/exam/opic/situations.json")]).then(([loaded, table]) => {
      const study = loaded.default as StudyData;
      const situations = table.default as Record<string, SituationInfo>;
      const models = byShare(study.models, situations);
      bundled = { ...study, models, first: models.filter((model) => situations[situationOf(model.id)]?.first === 0) };
      if (!gone) setData(bundled);
    });
    return () => {
      gone = true;
    };
  }, [data]);
  // 계정에서 들어온 것을 모르고 저장하면 그 스크립트가 지워진다 — 바로 다시 읽는다.
  useEffect(() => onExamRecords((event) => (event === "synced" ? setScripts(loadScripts()) : undefined)), []);
  const keep = (next: MyScript[]) => {
    setScripts(next);
    saveScripts(next);
  };
  const ko = locale === "ko";
  const openModel = (model: Model) => setAt({ at: "model", model, back: at });

  let title: string = ui.examStudy;
  let back: At | null = null;
  let body: ReactNode = null;
  if (at.at === "home") {
    if (mine) title = ui.opicMyScript;
    body = (
      <>
        {scripts.length ? (
          <section className="flex flex-col gap-2">
            {mine ? null : <h2 className="text-chat font-semibold text-ink">{ui.opicMyScript}</h2>}
            <div className={rows}>
            {scripts.map((one) => (
              <button key={one.id} type="button" data-study-script={one.id} onClick={() => setAt({ at: "script", id: one.id, back: at })} className={rowClass}>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-meta text-slate-400">{[baseKindName(ui, one.kind), topicName(ui, one.topic)].filter(Boolean).join(" · ")}</span>
                  <span lang="en" dir="ltr" className="line-clamp-2 text-body">{one.lines[0]!.en}</span>
                </span>
                <More />
              </button>
            ))}
            </div>
          </section>
        ) : null}
        {data && !mine ? (
          <>
            <ViewTabs mark="study-tab" label={ui.opicModels} value={String(grade)} onPick={(id) => setGrade(Number(id))} tabs={GRADE_NAMES.map((name, id) => ({ id: String(id), name }))} />
            <section data-study-first className="flex flex-col gap-1">
              <h2 className="text-title font-bold text-ink">{ui.opicStudyFirst}</h2>
              <ModelRows ui={ui} models={every ? data.first : data.first.slice(0, FIRST_SHOWN)} onModel={openModel} />
              {!every && data.first.length > FIRST_SHOWN ? <button type="button" data-study-first-more onClick={() => setEvery(true)} className={`self-start ${INLINE_BUTTON}`}>{ui.discoverMore}</button> : null}
            </section>
            <section className="flex flex-col gap-2">
              <ViewTabs mark="study-tab" label={ui.examStudy} value={by} onPick={setBy} tabs={[{ id: "kind", name: ui.opicByType }, { id: "topic", name: ui.vocabByTopic }]} />
              <div>
                {groupsBy(data.models, by).map((group) => {
                  const id = group.by === "kind" ? group.kind : group.topic;
                  return <GoRow key={id} label={groupName(ui, group)} data-study-group={id} onClick={() => setAt({ at: "list", ...group })} />;
                })}
              </div>
            </section>
          </>
        ) : null}
      </>
    );
  } else if (at.at === "list") {
    title = groupName(ui, at);
    back = start ? null : { at: "home" };
    body = data ? (
      <ModelRows ui={ui} models={data.models.filter((model) => (at.by === "kind" ? model.kind === at.kind : model.topic === at.topic))} onModel={openModel} />
    ) : null;
  } else if (at.at === "model" && data) {
    const { model, line } = at;
    const answer = model.answers[grade]!;
    title = `${baseKindName(ui, model.kind)} · ${topicName(ui, model.topic)}`;
    if (line === undefined) {
      back = at.back;
      body = (
        <ModelScreen
          ui={ui}
          locale={locale}
          data={data}
          model={model}
          grade={grade}
          swaps={swaps}
          onGrade={setGrade}
          onLine={(index) => setAt({ ...at, line: index })}
          onMake={(lines) => {
            const now = Date.now();
            const script: MyScript = { id: `script-${now}`, at: now, kind: model.kind, topic: model.topic, question: model.question, lines };
            keep(withScript(scripts, script));
            setAt({ at: "script", id: script.id, back: at });
          }}
        />
      );
    } else {
      const key = swapKey(model, grade, line);
      const mine = swaps[key] ?? [];
      const one = answer.lines[line]!;
      const en = fill(one.en, mine);
      back = { at: "model", model, back: at.back };
      body = (
        <LineScreen
          key={key}
          ui={ui}
          locale={locale}
          top={<SwapLine ui={ui} en={one.en} swaps={mine} onSwap={(slot, swap) => setSwaps((all) => ({ ...all, [key]: Object.assign([...(all[key] ?? [])], { [slot]: swap }) }))} />}
          en={en}
          ko={ko && isSame(mine) ? one.ko : undefined}
          own={isOwn(mine)}
          words={attached(answer.lines, answer.words)[line]!}
          notes={<Situation ui={ui} locale={locale} steps={[one.step]} frames={data.frames} line={{ kind: model.kind, topic: model.topic, level: grade }} first={attached(answer.lines, answer.frames)[line]!} skip={en} />}
          place={line}
          count={answer.lines.length}
          onMove={(to) => setAt({ ...at, line: to })}
        />
      );
    }
  } else if (at.at === "script") {
    const script = scripts.find((one) => one.id === at.id);
    const one = at.line === undefined ? undefined : script?.lines[at.line];
    const change = (lines: ScriptLine[]) => keep(scripts.map((old) => (old.id === at.id ? { ...old, lines } : old)));
    title = ui.opicMyScript;
    back = one ? { at: "script", id: at.id, back: at.back } : at.back;
    if (script && one && data) {
      const { lines } = script;
      const index = at.line!;
      body = (
        <LineScreen
          key={`${script.id}-${index}`}
          ui={ui}
          locale={locale}
          top={
            <EditLine
              key={one.en}
              ui={ui}
              line={one}
              index={index}
              last={lines.length === 1}
              onChange={(en) => change(lines.map((old, at) => (at === index ? { en, ...(old.step === undefined ? {} : { step: old.step }) } : old)))}
              onUp={() => { change(lines.map((old, at) => (at === index - 1 ? lines[index]! : at === index ? lines[index - 1]! : old))); setAt({ ...at, line: index - 1 }); }}
              onDrop={() => { change(lines.filter((_, at) => at !== index)); setAt({ at: "script", id: at.id, back: at.back }); }}
            />
          }
          en={one.en}
          ko={ko ? one.ko : undefined}
          own
          words={wordsIn(data.models, one.en)}
          notes={one.step === undefined ? null : <Situation ui={ui} locale={locale} steps={[one.step]} frames={data.frames} line={{ kind: script.kind, topic: script.topic, level: 1 }} skip={one.en} onAdd={(next) => change([...lines.slice(0, index + 1), next, ...lines.slice(index + 1)])} />}
          place={index}
          count={lines.length}
          onMove={(to) => setAt({ ...at, line: to })}
        />
      );
    } else if (script) {
      body = <ScriptScreen key={script.id} ui={ui} script={script} ko={ko} part={(index) => (PARTS[index] ? examText(PARTS[index]!, locale) : "")} onLine={(index) => setAt({ ...at, line: index })} onDelete={() => { keep(scripts.filter((old) => old.id !== script.id)); if (at.back && !(mine && scripts.length === 1)) setAt({ at: "home" }); else onClose(); }} />;
    }
  }
  return (
    <FullScreenLayer>
      <Plain key={at.at === "list" ? (at.by === "kind" ? at.kind : at.topic) : at.at === "script" ? `${at.id}-${at.line ?? ""}` : at.at === "model" ? `${at.model.id}-${at.line ?? ""}` : "home"} title={title} back={ui.guideClose} inner={back !== null} onBack={() => (back ? setAt(back) : onClose())}>
        {body}
      </Plain>
    </FullScreenLayer>
  );
}

/** 보기 전환 — 글자 밑줄 탭. */
function Tabs<T extends string | number>({ name, value, options, onPick }: { name: string; value: T; options: readonly { id: T; name: string }[]; onPick: (id: T) => void }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex gap-5 border-b border-line">
      {options.map((one) => (
        <button key={one.id} type="button" role="radio" aria-checked={value === one.id} data-study-tab={one.id} onClick={() => onPick(one.id)} className={`-mb-px min-h-11 border-b-2 px-1 text-chat ${value === one.id ? "border-ink font-semibold text-ink" : "border-transparent text-slate-400 hover:text-ink"}`}>
          {one.name}
        </button>
      ))}
    </div>
  );
}

const GRADE_NAMES = ["IM2", "IH", "AL"] as const;

const groupName = (ui: UICopy, group: Group): string => (group.by === "kind" ? baseKindName(ui, group.kind) : topicName(ui, group.topic));

/** 시험에 자주 나오는 상황부터(situations.json). */
const byShare = (models: readonly Model[], table: Record<string, SituationInfo>): Model[] => {
  const share = (model: Model) => table[situationOf(model.id)]?.share ?? 0;
  return [...models].sort((a, b) => share(b) - share(a));
};

/** 스크립트가 있는 유형이나 주제 — 자기소개가 먼저, 주제는 자주 나오는 것부터. */
function groupsBy(models: readonly Model[], by: Group["by"]): Group[] {
  if (by === "kind") return (["intro", ...DRILL_KINDS] as const).filter((kind) => models.some((model) => model.kind === kind)).map((kind) => ({ by, kind }));
  return [...new Set(models.filter((model) => model.kind !== "intro").map((model) => model.topic))].map((topic) => ({ by, topic }));
}

/** 스크립트 고르는 줄 — 유형 · 주제와 시험 질문. */
function ModelRows({ ui, models, onModel }: { ui: UICopy; models: readonly Model[]; onModel: (model: Model) => void }) {
  return (
    <div>
      {models.map((model) => (
        <GoRow
          key={model.id}
          data-study-model={model.id}
          onClick={() => onModel(model)}
          label={
            <span className="flex flex-col gap-0.5 font-normal">
              <span className="text-meta text-slate-400">{[baseKindName(ui, model.kind), topicName(ui, model.topic)].filter(Boolean).join(" · ")}</span>
              <span lang="en" dir="ltr" className="line-clamp-2 text-body leading-relaxed">{model.question.replace(/^Here is a situation for you to act out\. /, "")}</span>
            </span>
          }
        />
      ))}
    </div>
  );
}

const Bottom = ({ children }: { children: ReactNode }) => <div className="sticky bottom-0 -mx-4 mt-auto flex items-center gap-2 border-t border-line bg-canvas px-4 py-3">{children}</div>;

/** 자리를 누르면 후보와 내 말 칸이 문장 아래에 열린다. */
function Line({ en, swaps, open, onOpen }: { en: string; swaps: readonly (Swap | undefined)[]; open: number | null; onOpen: (slot: number) => void }) {
  return (
    <>
      {pieces(en).map((piece, index) =>
        "text" in piece ? (
          <span key={index}>{piece.text}</span>
        ) : (
          <button key={index} type="button" data-study-slot={piece.slot} aria-expanded={open === piece.slot} onClick={() => onOpen(piece.slot)} className={`border-b border-dashed px-0.5 py-1 font-semibold ${open === piece.slot ? "border-platinum bg-white/10 text-ink" : "border-platinum text-ink hover:bg-white/5"}`}>
            {filled(piece.options, swaps[piece.slot])}
          </button>
        ),
      )}
    </>
  );
}

function SwapPanel({ ui, options, value, onChange }: { ui: UICopy; options: readonly string[]; value: Swap | undefined; onChange: (swap: Swap) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label={ui.opicMyWords} className="flex flex-col">
        {options.length > 1 ? options.map((option, index) => {
          const on = typeof value !== "string" && (value ?? 0) === index;
          return (
            <button key={option} type="button" role="radio" aria-checked={on} lang="en" dir="ltr" data-study-option={index} onClick={() => onChange(index)} className={`flex min-h-11 items-center gap-3 px-1 text-start text-body hover:bg-white/5 ${on ? "font-semibold text-ink" : "text-slate-300"}`}>
              <span className="min-w-0 flex-1">{option}</span>
              {on ? <span aria-hidden>✓</span> : null}
            </button>
          );
        }) : null}
      </div>
      <label className="flex flex-col gap-1 text-note text-slate-400">
        {ui.opicMyWords}
        <input lang="en" dir="ltr" data-study-own value={typeof value === "string" ? value : ""} maxLength={120} onChange={(event) => onChange(event.target.value)} className="min-h-11 w-full rounded-xl bg-white/10 px-3 text-chat text-ink" />
      </label>
    </div>
  );
}

const optionsOf = (en: string, slot: number): string[] => pieces(en).flatMap((piece) => ("slot" in piece && piece.slot === slot ? piece.options : []));

function useSwaps() {
  const [swaps, setSwaps] = useState<(Swap | undefined)[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const change = (slot: number, swap: Swap) => setSwaps((list) => Object.assign([...list], { [slot]: swap }));
  return { swaps, open, change, toggle: (slot: number) => setOpen((now) => (now === slot ? null : slot)), own: swaps.some((swap) => typeof swap === "string" && swap.trim()) };
}

/** 대신 쓸 수 있는 문장 — 누르면 자리를 바꾸고, 듣고, 내 스크립트에 넣는다. */
function FrameCard({ ui, ko, frame, onAdd }: { ui: UICopy; ko: boolean; frame: Pair; onAdd?: (en: string) => void }) {
  const { swaps, open, change, toggle, own } = useSwaps();
  const [on, setOn] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const text = fill(frame.en, swaps);
  const meaning = ko ? <span lang="ko" className="break-keep text-note leading-relaxed text-slate-400">{fill(frame.ko, swaps.map((swap) => (typeof swap === "string" && swap.trim() ? "…" : swap)))}</span> : null;
  if (!on) {
    return (
      <button type="button" data-study-frame aria-expanded={false} onClick={() => setOn(true)} className="flex w-full flex-col gap-1 px-1 py-3 text-start hover:bg-white/5">
        <span lang="en" dir="ltr" className="text-chat leading-relaxed text-ink">{text}</span>
        {meaning}
      </button>
    );
  }
  return (
    <div data-study-frame className="flex flex-col gap-2 px-1 py-3">
      <p lang="en" dir="ltr" className="text-chat leading-loose text-ink">
        <Line en={frame.en} swaps={swaps} open={open} onOpen={toggle} />
      </p>
      {meaning}
      {open === null ? null : <SwapPanel ui={ui} options={optionsOf(frame.en, open)} value={swaps[open]} onChange={(swap) => change(open, swap)} />}
      <div className="flex items-center gap-4">
        {/* 앱이 쓴 문장만 공용 목소리로 — 내가 쓴 말이 들면 이 폰에서만 듣는다. */}
        <TTSButton text={text} lang={EXAM_SPEECH} voice={own ? undefined : EXAM_VOICE} ariaLabel={ui.listen} />
        {onAdd ? (
          <button type="button" data-study-add disabled={added === text} onClick={() => { onAdd(text); setAdded(text); }} className={act}>
            {added === text ? ui.opicAdded : ui.opicAddLine}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** 스크립트 한 줄 — 누르면 그 문장 화면. */
function Row({ en, ko, index, onOpen }: { en: string; ko?: string; index: number; onOpen: () => void }) {
  return (
    <button type="button" data-study-line={index} onClick={onOpen} className="flex w-full items-center gap-2 px-1 py-3 text-start hover:bg-white/5">
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span lang="en" dir="ltr" className="text-chat leading-relaxed text-ink">{en}</span>
        {ko ? <span lang="ko" className="break-keep text-note leading-relaxed text-slate-400">{ko}</span> : null}
      </span>
      <More />
    </button>
  );
}

const isOwn = (list: Swaps | undefined): boolean => Boolean(list?.some((swap) => typeof swap === "string" && swap.trim()));
/** 자리를 바꾸지 않은 줄인지 — 그때만 넣어 둔 해석이 맞는다. */
const isSame = (list: Swaps | undefined): boolean => !list?.some((swap) => (typeof swap === "string" ? swap.trim() : swap));

/** 스크립트 전체 — 질문, 답에 넣을 것, 등급마다 이어 읽는 모범답안. 문장을 누르면 그 문장만. */
function ModelScreen({ ui, locale, data, model, grade, swaps, onGrade, onLine, onMake }: { ui: UICopy; locale: ExamScreen["locale"]; data: StudyData; model: Model; grade: number; swaps: Record<string, Swaps>; onGrade: (grade: number) => void; onLine: (index: number) => void; onMake: (lines: ScriptLine[]) => void }) {
  const ko = locale === "ko";
  const answer = model.answers[grade]!;
  const mine = answer.lines.map((line, index) => {
    const list = swaps[swapKey(model, grade, index)];
    return { en: fill(line.en, list ?? []), step: line.step, own: isOwn(list), ...(isSame(list) ? { ko: line.ko } : {}) };
  });
  return (
    <>
      <Asked ui={ui} text={model.question} listen={<TTSButton text={model.question} lang={EXAM_SPEECH} voice={EXAM_VOICE} ariaLabel={ui.listen} />} />
      {ko ? (
        <section lang="ko" className="flex flex-col gap-1.5 pt-2 text-body text-slate-200">
          <h2 className="text-chat font-semibold text-ink">{ASKS_TITLE}</h2>
          <ul className="flex list-disc flex-col gap-1.5 ps-5">
            {model.asks.map((ask) => <li key={ask}>{ask}</li>)}
          </ul>
        </section>
      ) : null}
      <div className="flex items-center justify-between gap-3 pt-2">
        <h2 className={heading}>{ui.opicModels}</h2>
        <TTSButton text={mine.map((line) => line.en).join(" ")} lang={EXAM_SPEECH} voice={mine.some((line) => line.own) ? undefined : EXAM_VOICE} ariaLabel={ui.listen} />
      </div>
      <Tabs name={ui.opicModels} value={grade} onPick={onGrade} options={model.answers.map((one, id) => ({ id, name: one.grade }))} />
      <section data-study-answer className={rows}>
        {mine.map((line, index) => <Row key={index} en={line.en} ko={ko ? line.ko : undefined} index={index} onOpen={() => onLine(index)} />)}
      </section>
      <Situation ui={ui} locale={locale} steps={STUCK_STEPS} frames={data.frames} line={{ kind: model.kind, topic: model.topic, level: grade }} />
      <Bottom>
        <button type="button" data-study-make onClick={() => onMake(mine.map(({ en, step, ko: meaning }) => ({ en, step, ...(meaning ? { ko: meaning } : {}) })))} className={`flex-1 ${main}`}>
          {ui.opicMakeMine}
        </button>
      </Bottom>
    </>
  );
}

const FIRST = 3;
const MOST = 12;

/** 사전의 주석처럼 — "이유를 말할 때" 아래에 그 자리에서 대신 쓸 수 있는 문장. */
function Situation({ ui, locale, steps, frames, line, first = [], skip, onAdd }: { ui: UICopy; locale: ExamScreen["locale"]; steps: readonly number[]; frames: readonly Frame[]; line: { kind: StudyKind; topic?: string; level: number }; /** 이 답에서 바로 이 문장을 바꿔 쓰는 것. */ first?: readonly Pair[]; skip?: string; onAdd?: (line: ScriptLine) => void }) {
  const [all, setAll] = useState(false);
  return steps.map((step) => {
    const list = [...first, ...framesFor(frames, { ...line, step }).filter((frame) => fill(frame.en, []) !== skip && !first.some((one) => one.en === frame.en))].slice(0, MOST);
    if (!list.length) return null;
    return (
      <section key={step} data-study-when={step} className="flex flex-col gap-1 pt-4">
        <h2 className={heading}>{examText(STEPS[step]!.when, locale)}</h2>
        <div className={rows}>
        {list.slice(0, all ? MOST : FIRST).map((frame) => <FrameCard key={frame.en} ui={ui} ko={locale === "ko"} frame={frame} onAdd={onAdd ? (en) => onAdd({ en, step }) : undefined} />)}
        </div>
        {!all && list.length > FIRST ? <button type="button" data-study-more onClick={() => setAll(true)} className={`self-start ${act}`}>{ui.discoverMore}</button> : null}
      </section>
    );
  });
}

/** 문장 하나 — 해석, 분석과 사전 주석, 따라 말하기, 이 문장의 표현, 같은 상황에서 쓰는 다른 문장. */
function LineScreen({ ui, locale, top, en, ko, own, words, notes, place, count, onMove }: { ui: UICopy; locale: ExamScreen["locale"]; /** 자리를 바꾸거나 고치는 칸. */ top: ReactNode; en: string; /** 넣어 둔 해석(한국어 앱, 고치지 않은 줄). */ ko?: string; own: boolean; words: readonly Pair[]; notes: ReactNode; place: number; count: number; onMove: (to: number) => void }) {
  const analysis = useEnglishAnalysisOptional();
  const say = useSay(en, locale);
  const [asked, setAsked] = useState<{ en: string; text: string | null } | null>(null);
  const meaning = ko ?? (asked?.en === en ? asked.text : null);
  const translate = () => {
    setAsked({ en, text: null });
    void translateUtterance({ text: en, locale, interfaceLanguage: locale, targetLanguage: "en" })
      .catch(() => null)
      .then((text) => setAsked((now) => (now?.en === en ? (text ? { en, text } : null) : now)));
  };
  return (
    <>
      <section data-study-sentence className="flex flex-col gap-3">
        {top}
        {meaning ? <p lang={locale} dir="auto" data-study-meaning className="text-body leading-relaxed text-slate-300">{meaning}</p> : null}
        <div className="flex flex-wrap items-center gap-4">
          {/* 앱이 쓴 문장만 공용 목소리로 — 내가 쓴 말이 들면 이 폰에서만 듣는다. */}
          <TTSButton text={en} lang={EXAM_SPEECH} voice={own ? undefined : EXAM_VOICE} ariaLabel={ui.listen} />
          {ko || locale === "en" || meaning ? null : (
            <button type="button" data-study-translate disabled={asked?.en === en} onClick={translate} className={act}>
              {asked?.en === en ? ui.translating : ui.translation}
            </button>
          )}
          {analysis ? (
            <button type="button" data-study-analyze onClick={() => analysis.open({ selectedText: en, contextSentence: en, sourceType: "conversation", language: "en", intent: "sentence" })} className={act}>
              {ui.insightAnalyze}
            </button>
          ) : null}
        </div>
        <DictNotes key={en} text={en} language="en" />
      </section>
      <Heard ui={ui} en={en} say={say} />
      {words.length ? (
        <section className="flex flex-col gap-2 pt-4">
          <h2 className={heading}>{ui.opicStarters}</h2>
          <ul className="flex flex-col gap-1.5">
            {words.map((word) => (
              <li key={word.en} className="flex flex-wrap items-baseline gap-x-3 text-body text-ink">
                <span lang="en" dir="ltr">{word.en}</span>
                {locale === "ko" ? <span lang="ko" className="break-keep text-note text-slate-400">{word.ko}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {notes}
      <Bottom>
        <button type="button" data-study-prev aria-label={ui.studyChapterPrev} title={ui.studyChapterPrev} disabled={place === 0} onClick={() => onMove(place - 1)} className="flex size-12 items-center justify-center text-heading text-ink disabled:opacity-30"><span aria-hidden className="rtl:rotate-180">‹</span></button>
        <button type="button" data-study-speak disabled={say.limited && !say.listening} onClick={say.listening ? say.hearing.saidAll : say.start} className={`flex-1 ${main}`}>
          {say.listening ? ui.scriptSaidAll : say.said ? ui.roleplayPracticeRetry : ui.roleplayPracticeCta}
        </button>
        <button type="button" data-study-next aria-label={ui.studyChapterNext} title={ui.studyChapterNext} disabled={place === count - 1} onClick={() => onMove(place + 1)} className="flex size-12 items-center justify-center text-heading text-ink disabled:opacity-30"><span aria-hidden className="rtl:rotate-180">›</span></button>
      </Bottom>
    </>
  );
}

/** 따라 말하기 — 들린 말과 낱말을 대 보기만 한다(AI 판단 없음). */
function useSay(en: string, locale: ExamScreen["locale"]) {
  const { isPremium } = usePremium();
  const hearing = useHearing();
  const [listening, setListening] = useState(false);
  const [limited, setLimited] = useState(false);
  const [result, setResult] = useState<{ en: string; said: Awaited<ReturnType<typeof sayLine>> } | null>(null);
  const gone = useRef(false);
  const end = useRef<(() => void) | null>(null);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      end.current?.();
    };
  }, []);
  const listen = async () => {
    stopTts();
    setListening(true);
    const { onReady, ...options } = hearing.options;
    // scriptId가 있어야 서버가 낱말 대조만 하고(모델 없음), 한 번에 200자까지만 받는다.
    const said = await sayLine(en.slice(0, 200), { targetLanguage: "en", nativeLanguage: locale, isPremium, scriptId: "opic", mode: "shadow", compareOnly: true, onLimit: () => { if (!gone.current) setLimited(true); }, ...options, onReady: (endNow) => { end.current = endNow; onReady(endNow); } });
    end.current = null;
    if (gone.current) return;
    hearing.takeStuck();
    setListening(false);
    setResult({ en, said });
  };
  return { hearing, listening, limited, said: result?.en === en ? result.said : null, start: () => void listen() };
}

function Heard({ ui, en, say: { listening, limited, said } }: { ui: UICopy; en: string; say: ReturnType<typeof useSay> }) {
  const compared = said?.heard ? compareToTarget(en, said.heard) : null;
  if (!listening && !limited && !said) return null;
  return (
    <section data-study-say aria-live="polite" className="flex flex-col gap-2">
      {listening ? <p className="text-note text-slate-300">{ui.roleplayPracticeListening}</p> : null}
      {limited ? <p className="text-note text-warn">{ui.scriptLimit}</p> : null}
      {listening || !said ? null : !compared ? (
        <p className="text-note text-slate-300">{ui.opicNotHeard}</p>
      ) : (
        <>
          <Attempt outcomes={compared.outcomes} ui={ui} pauses={said.pauses} />
          {compared.clean ? <LineGrade ui={ui} exact unclear={said.unclear} pauses={said.pauses} /> : null}
        </>
      )}
    </section>
  );
}

/** 모범답안의 한 문장 — 자리를 바꿔 볼 수 있고, 바꾼 것은 스크립트 전체에도 남는다. */
function SwapLine({ ui, en, swaps, onSwap }: { ui: UICopy; en: string; swaps: Swaps; onSwap: (slot: number, swap: Swap) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <p lang="en" dir="ltr" className="text-title leading-loose text-ink">
        <Line en={en} swaps={swaps} open={open} onOpen={(slot) => setOpen((now) => (now === slot ? null : slot))} />
      </p>
      {open === null ? null : <SwapPanel ui={ui} options={optionsOf(en, open)} value={swaps[open]} onChange={(swap) => onSwap(open, swap)} />}
    </>
  );
}

/** 내 스크립트 — 전체를 이어 읽고, 문장을 누르면 그 문장만. */
function ScriptScreen({ ui, script, ko, part, onLine, onDelete }: { ui: UICopy; script: MyScript; ko: boolean; part: (index: number) => string; onLine: (index: number) => void; onDelete: () => void }) {
  const { lines } = script;
  /** 앞줄과 자리(시작·이어 가기…)가 달라지는 줄 앞에만 제목. */
  const places = placesOf(lines);
  const placeName = (index: number) => (index && places[index - 1] === places[index] ? "" : part(places[index]!));
  return (
    <>
      {script.question ? <Asked ui={ui} text={script.question} /> : null}
      <TTSButton text={lines.map((line) => line.en).join(" ")} lang={EXAM_SPEECH} ariaLabel={ui.listen} className="self-start" />
      <ol className={rows}>
        {lines.map((line, index) => (
          <li key={index} className="flex flex-col">
            {placeName(index) ? <h2 className="px-1 pt-3 text-note font-semibold text-slate-300">{placeName(index)}</h2> : null}
            <Row en={line.en} ko={ko ? line.ko : undefined} index={index} onOpen={() => onLine(index)} />
          </li>
        ))}
      </ol>
      <IconButton data-study-delete name="trash" label={ui.delete} onClick={onDelete} className="mt-8 self-end" />
    </>
  );
}

/** 내 문장 고치기 — 쓰는 동안은 여기에만 두고, 칸을 나가면 저장한다. */
function EditLine({ ui, line, index, last, onChange, onUp, onDrop }: { ui: UICopy; line: ScriptLine; index: number; last: boolean; onChange: (en: string) => void; onUp: () => void; onDrop: () => void }) {
  const [draft, setDraft] = useState(line.en);
  return (
    <div className="flex flex-col gap-1">
      <textarea lang="en" dir="ltr" data-study-edit aria-label={`${ui.opicMyScript} ${index + 1}`} value={draft} rows={1} maxLength={400} onChange={(event) => setDraft(event.target.value)} onBlur={() => (draft.trim() ? draft.trim() !== line.en && onChange(draft.trim()) : setDraft(line.en))} className="field-sizing-content min-h-12 resize-none rounded-xl bg-white/10 px-3 py-2.5 text-title leading-relaxed text-ink" />
      <div className="flex items-center gap-4">
        {index ? <button type="button" data-study-up onClick={onUp} className={act}>{ui.opicMoveUp}</button> : null}
        {last ? null : <IconButton data-study-drop name="trash" label={ui.delete} onClick={onDrop} />}
      </div>
    </div>
  );
}
