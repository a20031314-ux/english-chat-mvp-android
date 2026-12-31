"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Asked, Plain, askedName } from "@/components/exam/opic/ExamParts";
import { EXAM_SPEECH, EXAM_VOICE } from "@/components/exam/opic/QuestionScreen";
import { baseKindName } from "@/components/exam/opic/Result";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { TTSButton } from "@/components/TTSButton";
import type { UICopy } from "@/lib/copy";
import { examText, type ExamScreen } from "@/lib/exam/kit";
import { DRILL_KINDS, type DrillKind } from "@/lib/exam/opic/drill";
import { onExamRecords } from "@/lib/exam/marks";
import { loadScripts, saveScripts, withLine, withScript } from "@/lib/exam/opic/scripts";
import { ASKS_TITLE, FRAME_LEVELS, PARTS, STEPS, cueOf, fill, filled, framesFor, pieces, placesOf, type Model, type MyScript, type Pair, type ScriptLine, type Study as StudyData, type Swap } from "@/lib/exam/opic/study";
import { TOPIC_NAME } from "@/lib/exam/opic/survey";

/**
 * 스크립트 공부(무료) — 유형을 고르면 바꿔 끼우는 문장 틀과 등급별 모범답안, 거기서 만든 내 스크립트.
 * 한국어 뜻은 앱 언어가 한국어일 때만 보인다(자료가 영어와 한국어로만 있다). 광고는 없다.
 */

type At = { at: "home" } | { at: "kind"; kind: DrillKind } | { at: "model"; model: Model } | { at: "script"; id: string; back: At | null };

let bundled: StudyData | null = null;

const topicName = (ui: UICopy, topic?: string) => (topic && TOPIC_NAME[topic] ? (ui[TOPIC_NAME[topic]!] as string) : "");
const card = "flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4";
const rowClass = "flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-start text-ink hover:bg-white/5";
const main = "min-h-12 rounded-full bg-platinum px-5 text-chat font-semibold text-canvas hover:bg-platinum-hover";
const plain = "min-h-11 rounded-full border border-line px-4 text-note text-ink hover:bg-white/5";
const More = () => <span aria-hidden className="shrink-0 text-title text-slate-400 rtl:rotate-180">›</span>;

export function Study({ ui, locale, onClose, onPractice, start }: ExamScreen & { onPractice?: (kind: DrillKind) => void; start?: DrillKind | "mine" | { script: string } }) {
  /** MY에서 내 스크립트만 보러 왔나. */
  const mine = start === "mine";
  const first: At = typeof start === "object" ? { at: "script", id: start.script, back: null } : start && start !== "mine" ? { at: "kind", kind: start } : { at: "home" };
  const [at, setAt] = useState<At>(first);
  const [data, setData] = useState(bundled);
  const [scripts, setScripts] = useState<MyScript[]>(loadScripts);
  useEffect(() => {
    if (data) return;
    let gone = false;
    void import("@/lib/exam/opic/study.json").then((loaded) => {
      bundled = loaded.default as StudyData;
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
  const step = (index?: number) => (index === undefined || !STEPS[index] ? "" : examText(STEPS[index]!, locale));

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
            {scripts.map((one) => (
              <button key={one.id} type="button" data-study-script={one.id} onClick={() => setAt({ at: "script", id: one.id, back: at })} className={rowClass}>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-meta text-slate-400">{[baseKindName(ui, one.kind), topicName(ui, one.topic)].filter(Boolean).join(" · ")}</span>
                  <span lang="en" dir="ltr" className="line-clamp-2 text-body">{one.lines[0]!.en}</span>
                </span>
                <More />
              </button>
            ))}
          </section>
        ) : null}
        {mine ? null : <div className="flex flex-col gap-2">
          {DRILL_KINDS.map((kind) => (
            <button key={kind} type="button" data-study-kind={kind} onClick={() => setAt({ at: "kind", kind })} className={rowClass}>
              <span className="min-w-0 flex-1 text-chat font-semibold">{baseKindName(ui, kind)}</span>
              <More />
            </button>
          ))}
        </div>}
      </>
    );
  } else if (at.at === "kind") {
    title = baseKindName(ui, at.kind);
    back = start ? null : { at: "home" };
    body = data ? (
      <KindScreen
        key={at.kind}
        ui={ui}
        locale={locale}
        data={data}
        kind={at.kind}
        mine={scripts.find((one) => one.kind === at.kind)}
        onAdd={(line) => keep(withLine(scripts, at.kind, line, Date.now()))}
        onModel={(model) => setAt({ at: "model", model })}
        onScript={(id) => setAt({ at: "script", id, back: at })}
        onPractice={onPractice}
      />
    ) : null;
  } else if (at.at === "model") {
    const { model } = at;
    title = `${baseKindName(ui, model.kind)} · ${topicName(ui, model.topic)}`;
    back = { at: "kind", kind: model.kind };
    body = (
      <ModelScreen
        ui={ui}
        ko={ko}
        model={model}
        onMake={(lines) => {
          const now = Date.now();
          const script: MyScript = { id: `script-${now}`, at: now, kind: model.kind, topic: model.topic, question: model.question, lines };
          keep(withScript(scripts, script));
          setAt({ at: "script", id: script.id, back: at });
        }}
      />
    );
  } else {
    const script = scripts.find((one) => one.id === at.id);
    title = ui.opicMyScript;
    back = at.back;
    body = script ? <ScriptScreen key={script.id} ui={ui} script={script} step={step} part={(index) => (PARTS[index] ? examText(PARTS[index]!, locale) : "")} onChange={(lines) => keep(scripts.map((one) => (one.id === script.id ? { ...one, lines } : one)))} onDelete={() => { keep(scripts.filter((one) => one.id !== script.id)); if (at.back && !(mine && scripts.length === 1)) setAt({ at: "home" }); else onClose(); }} onPractice={onPractice} /> : null;
  }
  return (
    <FullScreenLayer>
      <Plain key={at.at === "kind" ? at.kind : at.at === "script" ? at.id : at.at === "model" ? at.model.id : "home"} title={title} back={ui.guideClose} inner={back !== null} onBack={() => (back ? setAt(back) : onClose())}>
        {body}
      </Plain>
    </FullScreenLayer>
  );
}

function Tabs<T extends string | number>({ name, value, options, onPick }: { name: string; value: T; options: readonly { id: T; name: string }[]; onPick: (id: T) => void }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-2">
      {options.map((one) => (
        <button key={one.id} type="button" role="radio" aria-checked={value === one.id} data-study-tab={one.id} onClick={() => onPick(one.id)} className={`min-h-11 rounded-full border px-4 text-note ${value === one.id ? "border-platinum bg-platinum text-canvas" : "border-line text-ink hover:bg-white/5"}`}>
          {one.name}
        </button>
      ))}
    </div>
  );
}

function KindScreen({ ui, locale, data, kind, mine, onAdd, onModel, onScript, onPractice }: { ui: UICopy; locale: ExamScreen["locale"]; data: StudyData; kind: DrillKind; mine?: MyScript; onAdd: (line: ScriptLine) => void; onModel: (model: Model) => void; onScript: (id: string) => void; onPractice?: (kind: DrillKind) => void }) {
  const models = data.models.filter((model) => model.kind === kind);
  const [tab, setTab] = useState<"frames" | "models">("frames");
  const [level, setLevel] = useState(1);
  return (
    <>
      {models.length ? <Tabs name={baseKindName(ui, kind)} value={tab} onPick={setTab} options={[{ id: "frames", name: ui.opicFrames }, { id: "models", name: ui.opicModels }]} /> : null}
      {tab === "models" ? (
        models.map((model) => (
          <button key={model.id} type="button" data-study-model={model.id} onClick={() => onModel(model)} className={rowClass}>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-meta text-slate-400">{[askedName(ui, model.question), topicName(ui, model.topic)].filter(Boolean).join(" · ")}</span>
              <span lang="en" dir="ltr" className="text-body leading-relaxed">{model.question}</span>
            </span>
            <More />
          </button>
        ))
      ) : (
        <>
          <Tabs name={ui.opicFrames} value={level} onPick={setLevel} options={FRAME_LEVELS.map((one, id) => ({ id, name: examText(one, locale) }))} />
          {framesFor(data.frames, kind, level).map((group) => (
            <section key={group.part} data-study-part={group.part} className="flex flex-col gap-2 pt-2">
              <h2 className="text-title font-semibold text-ink">{examText(PARTS[group.part]!.pick, locale)}</h2>
              {group.frames.map((frame) => (
                <FrameCard key={frame.id} ui={ui} ko={locale === "ko"} frame={frame} label={[examText(STEPS[frame.step]!, locale), topicName(ui, frame.topic)].filter(Boolean).join(" · ")} onAdd={(en) => onAdd({ en, step: frame.step })} />
              ))}
            </section>
          ))}
        </>
      )}
      {mine || onPractice ? (
        <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-line bg-canvas px-4 py-3">
          {mine ? (
            <button type="button" data-study-mine onClick={() => onScript(mine.id)} className={`flex-1 ${main}`}>
              {ui.opicMyScript}
            </button>
          ) : null}
          {onPractice ? (
            <button type="button" data-study-practice onClick={() => onPractice(kind)} className={`flex-1 ${mine ? "min-h-12 rounded-full border border-line px-5 text-chat font-semibold text-ink hover:bg-white/5" : main}`}>
              {ui.opicTryType}
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/** 자리를 누르면 후보와 내 말 칸이 문장 아래에 열린다. */
function Line({ en, swaps, open, onOpen }: { en: string; swaps: readonly (Swap | undefined)[]; open: number | null; onOpen: (slot: number) => void }) {
  return (
    <>
      {pieces(en).map((piece, index) =>
        "text" in piece ? (
          <span key={index}>{piece.text}</span>
        ) : (
          <button key={index} type="button" data-study-slot={piece.slot} aria-expanded={open === piece.slot} onClick={() => onOpen(piece.slot)} className={`rounded-lg border-b border-dashed px-1 py-1 font-semibold ${open === piece.slot ? "border-platinum bg-white/10 text-ink" : "border-platinum text-ink hover:bg-white/5"}`}>
            {filled(piece.options, swaps[piece.slot])}
          </button>
        ),
      )}
    </>
  );
}

function SwapPanel({ ui, options, value, onChange }: { ui: UICopy; options: readonly string[]; value: Swap | undefined; onChange: (swap: Swap) => void }) {
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <div className="flex flex-wrap gap-2">
        {options.map((option, index) => {
          const on = typeof value !== "string" && (value ?? 0) === index;
          return (
            <button key={option} type="button" lang="en" dir="ltr" data-study-option={index} aria-pressed={on} onClick={() => onChange(index)} className={`min-h-11 rounded-full border px-4 text-start text-note ${on ? "border-platinum bg-platinum text-canvas" : "border-line text-ink hover:bg-white/5"}`}>
              {option}
            </button>
          );
        })}
      </div>
      <input lang="en" dir="ltr" data-study-own aria-label={ui.opicMyWords} placeholder={ui.opicMyWords} value={typeof value === "string" ? value : ""} maxLength={120} onChange={(event) => onChange(event.target.value)} className="min-h-11 rounded-xl border border-line bg-canvas px-3 text-chat text-ink placeholder:text-slate-400" />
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

function FrameCard({ ui, ko, frame, label, onAdd }: { ui: UICopy; ko: boolean; frame: Pair; label?: string; onAdd?: (en: string) => void }) {
  const { swaps, open, change, toggle, own } = useSwaps();
  const [added, setAdded] = useState<string | null>(null);
  const text = fill(frame.en, swaps);
  return (
    <div data-study-frame className={card}>
      {label ? <span className="text-meta text-slate-400">{label}</span> : null}
      <p lang="en" dir="ltr" className="text-chat leading-loose text-ink">
        <Line en={frame.en} swaps={swaps} open={open} onOpen={toggle} />
      </p>
      {ko ? <p lang="ko" className="text-note leading-relaxed text-slate-300">{fill(frame.ko, swaps.map((swap) => (typeof swap === "string" && swap.trim() ? "…" : swap)))}</p> : null}
      {open === null ? null : <SwapPanel ui={ui} options={optionsOf(frame.en, open)} value={swaps[open]} onChange={(swap) => change(open, swap)} />}
      <div className="flex items-center gap-2">
        {/* 앱이 쓴 문장만 공용 목소리로 — 내가 쓴 말이 들면 이 폰에서만 듣는다. */}
        <TTSButton text={text} lang={EXAM_SPEECH} voice={own ? undefined : EXAM_VOICE} ariaLabel={ui.listen} />
        {onAdd ? (
          <button type="button" data-study-add disabled={added === text} onClick={() => { onAdd(text); setAdded(text); }} className={`ms-auto ${plain} disabled:opacity-60`}>
            {added === text ? <span aria-hidden>✓ </span> : null}
            {ui.opicAddLine}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function ModelScreen({ ui, ko, model, onMake }: { ui: UICopy; ko: boolean; model: Model; onMake: (lines: ScriptLine[]) => void }) {
  const [grade, setGrade] = useState(0);
  const answer = model.answers[grade]!;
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
      <h2 className="pt-2 text-title font-semibold text-ink">{ui.opicModels}</h2>
      <Tabs name={ui.opicModels} value={grade} onPick={setGrade} options={model.answers.map((one, id) => ({ id, name: one.grade }))} />
      <ModelBody key={grade} ui={ui} ko={ko} model={model} answer={answer} onMake={onMake} />
    </>
  );
}

function ModelBody({ ui, ko, answer, onMake }: { ui: UICopy; ko: boolean; model: Model; answer: Model["answers"][number]; onMake: (lines: ScriptLine[]) => void }) {
  const [swaps, setSwaps] = useState<Record<number, (Swap | undefined)[]>>({});
  const [open, setOpen] = useState<{ line: number; slot: number } | null>(null);
  const paragraphs = [...new Set(answer.lines.map((line) => line.p))];
  const whole = answer.lines.map((line, index) => fill(line.en, swaps[index] ?? [])).join(" ");
  const own = Object.values(swaps).some((list) => list.some((swap) => typeof swap === "string" && swap.trim()));
  return (
    <>
      <section data-study-answer className={card}>
        {paragraphs.map((p) => (
          <div key={p} className="flex flex-col gap-3">
            <p lang="en" dir="ltr" className="text-chat leading-loose text-ink">
              {answer.lines.map((line, index) =>
                line.p === p ? (
                  <span key={index}>
                    <Line en={line.en} swaps={swaps[index] ?? []} open={open?.line === index ? open.slot : null} onOpen={(slot) => setOpen((now) => (now?.line === index && now.slot === slot ? null : { line: index, slot }))} />{" "}
                  </span>
                ) : null,
              )}
            </p>
            {open && answer.lines[open.line]?.p === p ? (
              <SwapPanel key={`${open.line}-${open.slot}`} ui={ui} options={optionsOf(answer.lines[open.line]!.en, open.slot)} value={swaps[open.line]?.[open.slot]} onChange={(swap) => setSwaps((all) => ({ ...all, [open.line]: Object.assign([...(all[open.line] ?? [])], { [open.slot]: swap }) }))} />
            ) : null}
          </div>
        ))}
        <TTSButton text={whole} lang={EXAM_SPEECH} voice={own ? undefined : EXAM_VOICE} ariaLabel={ui.listen} className="self-start" />
      </section>
      <button type="button" data-study-make onClick={() => onMake(answer.lines.map((line, index) => ({ en: fill(line.en, swaps[index] ?? []), step: line.step })))} className={main}>
        {ui.opicMakeMine}
      </button>
      <section className="flex flex-col gap-2">
        <h2 className="text-chat font-semibold text-ink">{ui.opicFrames}</h2>
        {answer.frames.map((frame) => <FrameCard key={frame.en} ui={ui} ko={ko} frame={frame} />)}
      </section>
      <section className={card}>
        <h2 className="text-chat font-semibold text-ink">{ui.opicStarters}</h2>
        <ul className="flex flex-col gap-1.5">
          {answer.words.map((word) => (
            <li key={word.en} className="flex flex-wrap items-baseline gap-x-3 text-body text-ink">
              <span lang="en" dir="ltr">{word.en}</span>
              {ko ? <span lang="ko" className="text-note text-slate-400">{word.ko}</span> : null}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function ScriptScreen({ ui, script, step, part, onChange, onDelete, onPractice }: { ui: UICopy; script: MyScript; step: (index?: number) => string; part: (index: number) => string; onChange: (lines: ScriptLine[]) => void; onDelete: () => void; onPractice?: (kind: DrillKind) => void }) {
  const [outline, setOutline] = useState(false);
  /** 뼈대만 볼 때 눌러서 펴 본 줄. */
  const [shown, setShown] = useState<readonly number[]>([]);
  /** 고치는 줄 — 그 줄에만 옮기기·지우기. */
  const [editing, setEditing] = useState<number | null>(null);
  const { lines } = script;
  const whole = lines.map((line) => line.en).join(" ");
  /** 앞줄과 자리(시작·이어 가기…)가 달라지는 줄 앞에만 제목. */
  const places = placesOf(lines);
  const heading = (index: number) => (index && places[index - 1] === places[index] ? "" : part(places[index]!));
  const move = (from: number) => onChange(lines.map((line, index) => (index === from - 1 ? lines[from]! : index === from ? lines[from - 1]! : line)));
  return (
    <>
      {script.question ? <Asked ui={ui} text={script.question} /> : null}
      <div className="flex items-center gap-2">
        <TTSButton text={whole} lang={EXAM_SPEECH} ariaLabel={ui.listen} />
        <button type="button" data-study-outline aria-pressed={outline} onClick={() => { setOutline(!outline); setShown([]); }} className={`min-h-11 rounded-full border px-4 text-note ${outline ? "border-platinum bg-platinum text-canvas" : "border-line text-ink hover:bg-white/5"}`}>
          {ui.opicOutline}
        </button>
      </div>
      {/* 위에서 아래로 이어 말하는 답 하나 — 줄마다 카드로 나누지 않는다. */}
      <ol className="flex flex-col rounded-2xl border border-line bg-surface px-3 py-2">
        {lines.map((line, index) => (
          <li key={index} className="flex flex-col">
            {heading(index) ? <h2 className={`px-1 text-note font-semibold text-slate-300 ${index ? "mt-2 border-t border-line pt-4" : "pt-2"}`}>{heading(index)}</h2> : null}
            {outline ? (
              <button type="button" data-study-cue={index} aria-expanded={shown.includes(index)} onClick={() => setShown(shown.includes(index) ? shown.filter((one) => one !== index) : [...shown, index])} className="flex min-h-11 items-center px-1 py-1.5 text-start text-chat text-ink">
                <span lang="en" dir="ltr" className="leading-relaxed">{shown.includes(index) ? line.en : cueOf(line.en)}</span>
              </button>
            ) : (
              <div className="flex items-start gap-1">
                <textarea lang="en" dir="ltr" aria-label={`${ui.opicMyScript} ${index + 1}${step(line.step) ? ` · ${step(line.step)}` : ""}`} value={line.en} rows={1} maxLength={400} onFocus={() => setEditing(index)} onChange={(event) => onChange(lines.map((one, at) => (at === index ? { ...one, en: event.target.value } : one)))} className="field-sizing-content min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-transparent bg-transparent px-1 py-2 text-chat leading-relaxed text-ink focus:border-line focus:bg-canvas" />
                {editing === index ? (
                  <div className="flex shrink-0 items-center">
                    {index ? <button type="button" data-study-up aria-label={ui.opicMoveUp} title={ui.opicMoveUp} onClick={() => { move(index); setEditing(index - 1); }} className="flex size-11 items-center justify-center text-body text-slate-400"><span aria-hidden>↑</span></button> : null}
                    {lines.length > 1 ? <button type="button" data-study-drop aria-label={ui.delete} title={ui.delete} onClick={() => { setEditing(null); onChange(lines.filter((_, one) => one !== index)); }} className="flex size-11 items-center justify-center text-body text-slate-400"><span aria-hidden>✕</span></button> : null}
                  </div>
                ) : null}
              </div>
            )}
          </li>
        ))}
      </ol>
      {onPractice ? <button type="button" data-study-practice onClick={() => onPractice(script.kind)} className={main}>{ui.opicTryType}</button> : null}
      <button type="button" data-study-delete onClick={onDelete} className="min-h-11 self-center px-4 text-note text-slate-400">{ui.delete}</button>
    </>
  );
}
