"use client";

import { useEffect, useRef, useState } from "react";
import { SetChoice, SetView, WordsQuestion } from "@/components/exam/SetQuestion";
import { ExamLayer } from "@/components/exam/TypeMap";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { QuestionView, type Answer } from "@/components/studyMap/QuizPlayer";
import { maybeShowInterstitial } from "@/lib/ads";
import type { UICopy } from "@/lib/copy";
import { ITEM_GROUPS, isChoice, isWords, itemsOf, lastSolved, lineOf, noteSolved, pickItem, placeInSet, questionOf, readSolved, setOf, solvedLine, unitOf, type ExamItem, type ItemExam } from "@/lib/exam/items";
import { typeName, type ExamNext, type ExamScreen } from "@/lib/exam/kit";
import { stopTts } from "@/lib/ttsPlayer";

/** 토익·토플의 전체 화면 풀기와 지난 결과. 한 문장 문제는 퀴즈와 같은 문제 화면(QuestionView), 지문·소리·단어 완성은 SetQuestion. 푸는 동안 광고 없음. */

/** 한 번에 이만큼 풀면 끝 화면(지문 하나는 끝까지 풀고), 이어서 하기로 계속. */
const ROUND = 5;
type Done = { id: string; right: boolean };

export function itemNext(exam: ItemExam): ExamNext | null {
  const item = pickItem(itemsOf(exam), readSolved(exam));
  return item ? { itemId: item.id, typeId: item.type, text: lineOf(exam, item) } : null;
}

export function ItemPractice({ exam, ui, locale, itemId, typeId, onClose }: ExamScreen & { exam: ItemExam; itemId?: string; typeId?: string }) {
  const items = itemsOf(exam);
  const pick = (): ExamItem[] => {
    const item = pickItem(items, readSolved(exam), typeId);
    return item ? unitOf(exam, item) : [];
  };
  // 지금 푸는 묶음(지문 하나의 문제들, 지문이 없으면 문제 하나)과 그 안의 자리.
  const [unit, setUnit] = useState<{ serial: number; at: number; items: ExamItem[] }>(() => {
    const first = items.find((one) => one.id === itemId);
    return { serial: 0, at: 0, items: first ? unitOf(exam, first) : pick() };
  });
  const [done, setDone] = useState<Done[]>([]);
  const [ended, setEnded] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (unit.serial || ended) top.current?.scrollIntoView({ block: "start" });
  }, [unit.serial, ended]);
  useEffect(() => () => stopTts(), []);
  const close = () => {
    if (ended) void maybeShowInterstitial("quizEnd");
    onClose();
  };
  const fresh = () => setUnit((now) => ({ serial: now.serial + 1, at: 0, items: pick() }));
  const next = () => {
    if (unit.at + 1 < unit.items.length) setUnit({ ...unit, at: unit.at + 1 });
    else if (done.length >= ROUND) setEnded(true);
    else fresh();
  };
  const item = unit.items[unit.at];
  const set = item ? setOf(exam, item) : null;
  const name = typeId ? typeName(ITEM_GROUPS[exam], typeId, locale) : (ui[exam === "toeic" ? "examToeic" : "examToefl"] as string);
  return (
    <ExamLayer title={name} close={ui.billingClose} onClose={close}>
      <div ref={top} className="-mt-4 scroll-mt-4" aria-hidden />
      {ended ? (
        <End
          ui={ui}
          exam={exam}
          done={done}
          onClose={close}
          onContinue={() => {
            setEnded(false);
            setDone([]);
            fresh();
          }}
        />
      ) : item ? (
        <>
          {set ? <SetView key={unit.serial} exam={exam} set={set} ui={ui} /> : null}
          <Question
            key={`${unit.serial}-${unit.at}`}
            exam={exam}
            item={item}
            last={unit.at + 1 >= unit.items.length}
            ui={ui}
            locale={locale}
            onResult={(right) => {
              noteSolved(exam, item.id, right);
              setDone((now) => [...now, { id: item.id, right }]);
            }}
            onNext={next}
          />
        </>
      ) : null}
    </ExamLayer>
  );
}

function Question({ exam, item, last, ui, locale, onResult, onNext }: { exam: ItemExam; item: ExamItem; last: boolean; ui: UICopy; locale: string; onResult: (right: boolean) => void; onNext: () => void }) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const give = (value: Answer) => {
    if (answer) return;
    setAnswer(value);
    onResult(value.correct);
  };
  const set = setOf(exam, item);
  if (!isWords(item) && !set) return <QuestionView ui={ui} locale={locale} language="en" question={questionOf(item, locale)} answered={answer} onAnswer={give} onNext={onNext} autoAdvance={false} />;
  return (
    <section data-exam-item={item.id} className="flex flex-col gap-4">
      {isWords(item) ? (
        <WordsQuestion item={item} ui={ui} locale={locale} answered={Boolean(answer)} onAnswer={(correct) => give({ correct })} />
      ) : isChoice(item) && set ? (
        <SetChoice
          item={item}
          set={set}
          blank={placeInSet(exam, item)}
          ui={ui}
          locale={locale}
          last={last}
          picked={picked}
          onPick={(at) => {
            setPicked(at);
            give({ correct: at === item.answer });
          }}
        />
      ) : null}
      {answer ? (
        <div className="flex items-center justify-between gap-2">
          <span role="status" className={`text-note font-semibold ${answer.correct ? "text-good" : "text-bad"}`}>{answer.correct ? `✓ ${ui.quizRight}` : ui.quizWrong}</span>
          <button type="button" data-exam-go onClick={onNext} className="min-h-11 rounded-full bg-platinum px-6 text-note font-semibold text-canvas hover:bg-platinum-hover">
            {ui.scriptNext}
          </button>
        </div>
      ) : null}
    </section>
  );
}

function End({ ui, exam, done, onClose, onContinue }: { ui: UICopy; exam: ItemExam; done: readonly Done[]; onClose: () => void; onContinue: () => void }) {
  return (
    <div data-exam-end className="flex flex-col gap-5">
      <ol className="flex flex-col gap-2">
        {done.map((one, at) => (
          <SolvedLine key={`${one.id}-${at}`} exam={exam} id={one.id} right={one.right} ui={ui} />
        ))}
      </ol>
      <div className="flex gap-2">
        <button type="button" data-exam-end-close onClick={onClose} className="min-h-12 flex-1 rounded-xl border border-line px-4 text-note text-slate-200 hover:bg-white/5">
          {ui.billingClose}
        </button>
        <button type="button" data-exam-continue onClick={onContinue} className="min-h-12 flex-1 rounded-xl bg-platinum px-4 text-note font-semibold text-canvas hover:bg-platinum-hover">
          {ui.mapContinue}
        </button>
      </div>
      {/* 시험 문제를 한 판 푼 끝 화면, 버튼 아래 네이티브 하나. */}
      <NativeAdSlot feedId="results" slotKey="exam-end" spaced />
    </div>
  );
}

function SolvedLine({ exam, id, right, ui, meta, onClick }: { exam: ItemExam; id: string; right: boolean; ui: UICopy; meta?: string; onClick?: () => void }) {
  const item = itemsOf(exam).find((one) => one.id === id);
  if (!item) return null;
  const text = solvedLine(exam, item);
  const body = (
    <>
      <span aria-label={right ? ui.quizRight : ui.quizWrong} className={`shrink-0 text-chat ${right ? "text-good" : "text-bad"}`}>{right ? "✓" : "✗"}</span>
      <span className="min-w-0 flex-1">
        {meta ? <span className="block text-meta text-slate-400">{meta}</span> : null}
        <span lang="en" dir="ltr" className="line-clamp-2 text-note text-ink">{text}</span>
      </span>
      {onClick ? <span aria-hidden className="shrink-0 text-title text-slate-400 rtl:rotate-180">›</span> : null}
    </>
  );
  const box = "flex min-h-14 w-full items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5 text-start";
  return <li>{onClick ? <button type="button" data-exam-solved={id} onClick={onClick} className={`${box} hover:bg-white/10`}>{body}</button> : <div className={box}>{body}</div>}</li>;
}

/** 지난 결과 — 푼 문제를 새것부터, [전체 | 틀린 문제]. 누르면 그 문제를 다시 푼다. */
export function ItemPast({ exam, ui, locale, onClose }: ExamScreen & { exam: ItemExam }) {
  const [wrongOnly, setWrongOnly] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const solved = lastSolved(readSolved(exam)).filter((one) => itemsOf(exam).some((item) => item.id === one.id));
  const shown = solved.filter((one) => !wrongOnly || !one.right);
  if (open) return <ItemPractice exam={exam} ui={ui} locale={locale} itemId={open} onClose={() => setOpen(null)} />;
  return (
    <ExamLayer title={ui.examPast} close={ui.billingClose} onClose={onClose}>
      <div role="radiogroup" aria-label={ui.examPast} className="flex gap-2">
        {[false, true].map((wrong) => (
          <button
            key={String(wrong)}
            type="button"
            role="radio"
            aria-checked={wrongOnly === wrong}
            data-exam-past={wrong ? "wrong" : "all"}
            onClick={() => setWrongOnly(wrong)}
            className={`min-h-11 rounded-full border px-4 text-note font-semibold ${wrongOnly === wrong ? "border-transparent bg-platinum text-canvas" : "border-line text-slate-400 hover:bg-white/5"}`}
          >
            {wrong ? ui.examWrong : ui.filterAll}
          </button>
        ))}
      </div>
      {shown.length ? (
        <ol className="flex flex-col gap-2">
          {shown.map((one) => {
            const type = itemsOf(exam).find((item) => item.id === one.id)!.type;
            const day = new Date(one.at).toLocaleDateString(locale, { month: "short", day: "numeric" });
            return <SolvedLine key={one.id} exam={exam} id={one.id} right={one.right} ui={ui} meta={`${day} · ${typeName(ITEM_GROUPS[exam], type, locale)}`} onClick={() => setOpen(one.id)} />;
          })}
        </ol>
      ) : (
        <p className="py-8 text-center text-note text-slate-400">{ui.examPastEmpty}</p>
      )}
    </ExamLayer>
  );
}
