"use client";

import { useEffect, useRef, useState } from "react";
import { ACT_BUTTON, GoRow, IconButton, LineIcon, ViewTabs } from "@/components/Controls";
import { NoteTag } from "@/components/exam/NoteTag";
import { ChoiceQuestion, NoteList, SetView, WordsQuestion } from "@/components/exam/SetQuestion";
import { ExamLayer } from "@/components/exam/TypeMap";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { PracticeBanner } from "@/components/PracticeBanner";
import { QuestionView, type Answer } from "@/components/studyMap/QuizPlayer";
import { maybeShowInterstitial } from "@/lib/ads";
import type { UICopy } from "@/lib/copy";
import { grammarCard, grammarOfPoint } from "@/lib/curriculum/grammarBook/en";
import { byDay } from "@/lib/exam/days";
import { dropSolved, ITEM_GROUPS, isChoice, isOrder, isWords, itemsOf, lastSolved, noteSolved, pickItem, placeInSet, questionOf, readSolved, setOf, solvedLine, unitOf, type ExamItem, type ItemExam } from "@/lib/exam/items";
import { goalUnit, noteProgress } from "@/lib/exam/mastery";
import { typeName, type ExamNext, type ExamScreen } from "@/lib/exam/kit";
import { stopTts } from "@/lib/ttsPlayer";

/** 토익·토플의 전체 화면 풀기와 지난 결과. 한 문장 문제는 퀴즈와 같은 문제 화면(QuestionView), 지문·소리·단어 완성은 SetQuestion. 푸는 동안 광고는 아래가 비었을 때의 배너뿐(PracticeBanner). */

/** 한 번에 이만큼 풀면 끝 화면(지문 하나는 끝까지 풀고), 이어서 하기로 계속. */
const ROUND = 5;
type Done = { id: string; right: boolean };

export function itemNext(exam: ItemExam): ExamNext | null {
  const item = pickItem(itemsOf(exam), readSolved(exam));
  return item ? { itemId: item.id, typeId: item.type } : null;
}

/** onDelete — 기록에서 연 문제를 답하기 전에만 지울 수 있다(답하면 새 기록). */
export function ItemPractice({ exam, ui, locale, itemId, typeId, only, goal, onClose, onDelete }: ExamScreen & { exam: ItemExam; itemId?: string; typeId?: string; /** 이 문제들만 차례로 — 다 풀면 끝. */ only?: readonly string[]; /** 목표 범위에서 지금 물을 것만 — 다 물으면 끝. */ goal?: { name: string }; onDelete?: () => void }) {
  const items = itemsOf(exam);
  const [done, setDone] = useState<Done[]>([]);
  const pick = (): ExamItem[] => {
    if (only) {
      const left = only.filter((id) => !done.some((one) => one.id === id)).flatMap((id) => items.find((one) => one.id === id) ?? []);
      // 같은 지문의 문제는 지문을 두고 이어서.
      const set = left[0] ? setOf(exam, left[0]) : null;
      return set ? left.filter((one) => setOf(exam, one) === set) : left.slice(0, 1);
    }
    if (goal) return goalUnit(exam);
    const item = pickItem(items, readSolved(exam), typeId);
    return item ? unitOf(exam, item) : [];
  };
  // 지금 푸는 묶음(지문 하나의 문제들, 지문이 없으면 문제 하나)과 그 안의 자리.
  const [unit, setUnit] = useState<{ serial: number; at: number; items: ExamItem[] }>(() => {
    const first = items.find((one) => one.id === itemId);
    return { serial: 0, at: 0, items: first ? unitOf(exam, first) : pick() };
  });
  /** 지금 문제에 답했는가 — 지문에 근거와 이름표가 붙는 때. */
  const [solved, setSolved] = useState(false);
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
  const fresh = () => {
    const items = pick();
    if (!items.length) return setEnded(true);
    setUnit((now) => ({ serial: now.serial + 1, at: 0, items }));
  };
  const next = () => {
    setSolved(false);
    if (unit.at + 1 < unit.items.length) setUnit({ ...unit, at: unit.at + 1 });
    else if (!only && done.length >= ROUND) setEnded(true);
    else fresh();
  };
  const item = unit.items[unit.at];
  const set = item ? setOf(exam, item) : null;
  const name = goal ? goal.name : typeId ? typeName(ITEM_GROUPS[exam], typeId, locale) : (ui[exam === "toeic" ? "examToeic" : "examToefl"] as string);
  return (
    <ExamLayer title={name} close={ui.billingClose} onClose={close}>
      <div ref={top} className="-mt-4 scroll-mt-4" aria-hidden />
      {ended ? (
        <End
          ui={ui}
          exam={exam}
          done={done}
          onContinue={
            only ? close : goal && !pick().length
              ? undefined
              : () => {
                  setEnded(false);
                  setDone([]);
                  fresh();
                }
          }
        />
      ) : item ? (
        <>
          {set ? <SetView key={unit.serial} exam={exam} set={set} ui={ui} locale={locale} upto={placeInSet(exam, item) - (solved ? 0 : 1)} explain={solved ? item : undefined} /> : null}
          <Question
            key={`${unit.serial}-${unit.at}`}
            exam={exam}
            item={item}
            last={unit.at + 1 >= unit.items.length}
            ui={ui}
            locale={locale}
            onResult={(right) => {
              setSolved(true);
              noteSolved(exam, item.id, right);
              noteProgress(exam, item, right);
              setDone((now) => [...now, { id: item.id, right }]);
            }}
            onNext={next}
          />
          {onDelete && !done.length && !unit.serial ? <IconButton name="trash" data-exam-solved-delete label={ui.delete} onClick={onDelete} className="mt-8 self-end" /> : null}
          <PracticeBanner questionKey={`${unit.serial}-${unit.at}`} />
        </>
      ) : null}
    </ExamLayer>
  );
}

/** 틀린 문제가 묻는 문법 한 장 — 그 문제의 해설 이름표가 이미 같은 장을 열면 없음. */
function missedGrammar(item: ExamItem) {
  const key = item.point && grammarOfPoint(item.point);
  const card = key && !item.notes?.some((note) => note.key === key) ? grammarCard("en", key) : null;
  return card ? { key: card.key, ko: card.name.ko ?? card.name.en, en: card.name.en } : null;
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
  const grammar = answer && !answer.correct ? missedGrammar(item) : null;
  if (isOrder(item))
    return (
      <>
        <QuestionView ui={ui} locale={locale} language="en" question={questionOf(item)} answered={answer} onAnswer={give} onNext={onNext} autoAdvance={false} />
        {answer ? <NoteList explain={item} locale={locale} /> : null}
      </>
    );
  return (
    <section data-exam-item={item.id} className="flex flex-col gap-4">
      {isWords(item) ? (
        <>
          <WordsQuestion item={item} ui={ui} locale={locale} answered={Boolean(answer)} onAnswer={(correct) => give({ correct })} />
          {answer ? <NoteList explain={item} locale={locale} /> : null}
        </>
      ) : (
        <ChoiceQuestion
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
      )}
      {answer ? (
        <div className="flex flex-col gap-3">
          <p className="text-note">
            <span role="status" className={`font-semibold ${answer.correct ? "text-good" : "text-bad"}`}>{answer.correct ? `✓ ${ui.quizRight}` : ui.quizWrong}</span>
            {grammar ? <NoteTag note={grammar} locale={locale} /> : null}
          </p>
          <button type="button" data-exam-go onClick={onNext} className={ACT_BUTTON}>
            {ui.scriptNext}
          </button>
        </div>
      ) : null}
    </section>
  );
}

function End({ ui, exam, done, onContinue }: { ui: UICopy; exam: ItemExam; done: readonly Done[]; /** 없으면 지금 더 풀 것이 없다. */ onContinue?: () => void }) {
  return (
    <div data-exam-end className="flex flex-col gap-5">
      {[false, true].map((right) => {
        const list = done.filter((one) => one.right === right);
        if (!list.length) return null;
        return (
          <section key={String(right)}>
            {right ? null : <h2 className="text-title font-bold text-ink">{ui.examWrong}</h2>}
            <ol>
              {list.map((one, at) => (
                <li key={`${one.id}-${at}`} className="flex gap-3 border-b border-line py-3.5 last:border-b-0">
                  <span role="img" aria-label={right ? ui.quizRight : ui.quizWrong} className={right ? "text-good" : "text-bad"}><LineIcon name={right ? "check" : "close"} className="size-5" /></span>
                  <Solved exam={exam} id={one.id} />
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      {onContinue ? <button type="button" data-exam-continue onClick={onContinue} className={ACT_BUTTON}>{ui.mapContinue}</button> : <p className="text-center text-note text-slate-400">{ui.examGoalRest}</p>}
      {/* 시험 문제를 한 판 푼 끝 화면, 버튼 아래 네이티브 하나. */}
      <NativeAdSlot feedId="results" slotKey="exam-end" spaced />
    </div>
  );
}

/** 답을 넣은 문장 — 넣은 답만 초록. */
function Solved({ exam, id }: { exam: ItemExam; id: string }) {
  const item = itemsOf(exam).find((one) => one.id === id);
  if (!item) return null;
  // 빈칸이 하나뿐인 문장은 답을 그 자리에, 지문·소리·단어 완성은 한 줄로.
  const [before, after] = isChoice(item) && item.text.includes("____") ? item.text.split("____") : [solvedLine(exam, item)];
  return (
    <span lang="en" dir="ltr" className="line-clamp-3 min-w-0 flex-1 text-chat font-normal leading-relaxed text-ink">
      {before}
      {after !== undefined && isChoice(item) ? <><b className="font-semibold text-good">{item.options[item.answer]}</b>{after}</> : null}
    </span>
  );
}

/** 기록 — 푼 문제를 새것부터, [전체 | 틀린 문제]. 누르면 그 문제를 다시 푼다. start = 틀린 문제부터, 또는 그날 푼 것이 보이게. */
export function ItemPast({ exam, ui, locale, start, onClose }: ExamScreen & { exam: ItemExam; start?: "wrong" | number }) {
  const [wrongOnly, setWrongOnly] = useState(start === "wrong");
  const [open, setOpen] = useState<string | null>(null);
  const solved = lastSolved(readSolved(exam)).filter((one) => itemsOf(exam).some((item) => item.id === one.id));
  const shown = solved.filter((one) => !wrongOnly || !one.right);
  const day = useRef<HTMLElement>(null);
  useEffect(() => {
    // 새 브라우저에서는 약속을 돌려줘서 그대로 넘기지 않는다.
    day.current?.scrollIntoView();
  }, []);
  const isStart = (at: number) => typeof start === "number" && new Date(at).toDateString() === new Date(start).toDateString();
  if (open) return <ItemPractice exam={exam} ui={ui} locale={locale} itemId={open} onClose={() => setOpen(null)} onDelete={() => { dropSolved(exam, open); setOpen(null); }} />;
  return (
    <ExamLayer title={ui.examPast} close={ui.billingClose} onClose={onClose}>
      <ViewTabs mark="exam-past" label={ui.examPast} value={wrongOnly ? "wrong" : "all"} tabs={[{ id: "all", name: ui.filterAll }, { id: "wrong", name: ui.examWrong }]} onPick={(id) => setWrongOnly(id === "wrong")} />
      {shown.length ? (
        byDay(shown, locale).map(([name, list]) => (
          <section key={name} ref={isStart(list[0]!.at) ? day : undefined}>
            <h2 className="text-note text-slate-400">{name}</h2>
            {list.map((one) => <GoRow key={one.id} label={<Solved exam={exam} id={one.id} />} data-exam-solved={one.id} onClick={() => setOpen(one.id)} />)}
          </section>
        ))
      ) : (
        <p className="py-8 text-center text-note text-slate-400">{ui.examPastEmpty}</p>
      )}
      {/* 푼 문제 기록의 맨 아래 네이티브 하나. */}
      <NativeAdSlot feedId="exam-past" slotKey="exam-past-end" spaced />
    </ExamLayer>
  );
}
