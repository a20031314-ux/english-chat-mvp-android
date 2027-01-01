"use client";

import { useEffect, useMemo, useState } from "react";
import { ACT_BUTTON, BottomBar, ChoiceRow, GoRow, IconButton, MarkKey, StateMark, ViewTabs, type Mark } from "@/components/Controls";
import { ItemPractice } from "@/components/exam/ItemPractice";
import { ExamLayer } from "@/components/exam/TypeMap";
import { WordPractice } from "@/components/exam/WordPractice";
import { DictionarySheet } from "@/components/studyMap/Dictionary";
import { openLesson } from "@/lib/appIntents";
import { grammarOfPoint } from "@/lib/curriculum/grammarBook/en";
import type { ItemExam } from "@/lib/exam/items";
import { examText, type ExamScreen } from "@/lib/exam/kit";
import { onExamRecords } from "@/lib/exam/marks";
import { goalUnit, levelOf, readProgress, type Level } from "@/lib/exam/mastery";
import { GOALS, goalScore, inGoal, pointsOf, setGoalScore } from "@/lib/exam/points";
import { hasWords, loadGoalWords, nextWord, readWordStates, wordLevel, type GoalWord } from "@/lib/exam/words";

const MARK: Record<Level, Mark> = { sure: "full", learning: "half", none: "empty" };
/** 단어 목록에 보일 줄 — 마지막에 답한 것부터. */
const SHOWN = 100;

/** 목표 범위 — 그 점수를 목표로 확실히 익힐 항목과 단어 전부, 익힌 수. 수를 보이는 화면은 모의고사 결과와 여기뿐(사용자 2027-01-01). */
export function GoalScreen({ exam, ui, locale, onClose }: ExamScreen & { exam: ItemExam }) {
  const [view, setView] = useState<"points" | "words">("points");
  const [score, setScore] = useState(() => goalScore(exam));
  const [picking, setPicking] = useState(false);
  const [open, setOpen] = useState(false);
  const [deck, setDeck] = useState<GoalWord[] | null>(null);
  const [word, setWord] = useState<string | null>(null);
  const [, setArrived] = useState(0);
  useEffect(() => onExamRecords(() => setArrived((n) => n + 1)), []);
  useEffect(() => {
    if (hasWords(exam)) void loadGoalWords(exam).then(setDeck, () => undefined);
  }, [exam]);
  const goal = GOALS[exam]!;
  const nameOf = (n: number) => ui.examGoal.replace("{n}", String(n));
  const title = nameOf(score);
  const words = useMemo(() => deck?.filter((one) => one.from <= score) ?? null, [deck, score]);
  const close = () => setOpen(false);
  if (open && view === "words" && words) return <WordPractice exam={exam} words={words} title={title} ui={ui} locale={locale} onClose={close} />;
  if (open) return <ItemPractice exam={exam} ui={ui} locale={locale} goal={{ name: title }} onClose={close} />;
  if (picking)
    return (
      <ExamLayer title={ui.examGoalScore} close={ui.billingClose} onClose={() => setPicking(false)}>
        <div role="radiogroup" aria-label={ui.examGoalScore}>
          {goal.scores.map((one) => (
            <ChoiceRow key={one} data-exam-goal-score={one} label={nameOf(one)} on={one === score} onClick={() => { setGoalScore(exam, one); setScore(one); setPicking(false); }} />
          ))}
        </div>
      </ExamLayer>
    );
  const names: Record<Level, string> = { sure: ui.examGoalSure, learning: ui.examGoalLearning, none: ui.examGoalNone };
  const progress = readProgress(exam);
  const states = readWordStates(exam);
  const levels = view === "words" ? (words ?? []).map((one) => wordLevel(states[one.w])) : pointsOf(exam, score).map((one) => levelOf(progress.get(one.id)));
  const met = (words ?? []).filter((one) => states[one.w]).sort((a, b) => states[b.w]![2] - states[a.w]![2]).slice(0, SHOWN);
  const more = view === "words" ? Boolean(words && nextWord(words, states)) : goalUnit(exam).length > 0;
  return (
    <ExamLayer title={title} close={ui.billingClose} onClose={onClose}>
      {hasWords(exam) ? <ViewTabs mark="exam-goal-view" label={title} value={view} tabs={[{ id: "points", name: ui.examGoalPoints }, { id: "words", name: ui.partVocab }]} onPick={setView} /> : null}
      {levels.length ? (
        <div className="flex items-center justify-between">
          <p data-exam-goal-count className="flex items-center gap-2 text-focus font-bold text-ink">
            <StateMark mark="full" name={ui.examGoalSure} />
            <span dir="ltr">{levels.filter((one) => one === "sure").length} / {levels.length}</span>
          </p>
          <IconButton name="edit" data-exam-goal-pick label={ui.examGoalScore} onClick={() => setPicking(true)} />
        </div>
      ) : null}
      {view === "points" || met.length ? <MarkKey marks={(["sure", "learning", "none"] as const).filter((level) => view === "points" || level !== "none").map((level) => ({ mark: MARK[level], name: names[level] }))} /> : null}
      {view === "points" ? (
        <div className="flex flex-col gap-8 pt-4">
          {goal.groups.map((group) => (
            <section key={group.id}>
              <h3 className="text-title font-bold text-ink">{examText(group.name, locale)}</h3>
              <ul>
                {group.points.filter((one) => inGoal(one, score)).map((one) => {
                  const level = levelOf(progress.get(one.id));
                  const mark = <StateMark mark={MARK[level]} name={names[level]} />;
                  const name = examText(one.name, locale);
                  const grammar = grammarOfPoint(one.id);
                  return (
                    <li key={one.id} data-exam-point={one.id} className="border-b border-line last:border-b-0">
                      {grammar ? (
                        <GoRow data-exam-point-card={grammar} mark={mark} label={name} onClick={() => openLesson({ language: "en", key: grammar, above: true })} />
                      ) : (
                        <p className="flex min-h-14 items-center gap-3 py-2.5 text-chat font-semibold text-ink">{mark}{name}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div>
          {met.map((one) => {
            const level = wordLevel(states[one.w]);
            return <GoRow key={one.w} data-exam-goal-word={one.w} label={<span className="flex items-center gap-3"><StateMark mark={MARK[level]} name={names[level]} /><span lang="en" dir="ltr">{one.w}</span></span>} onClick={() => setWord(one.w)} />;
          })}
        </div>
      )}
      {view === "points" || words ? (
        <BottomBar>
          {more ? (
            <button type="button" data-exam-goal-start onClick={() => setOpen(true)} className={ACT_BUTTON}>{ui.lessonToQuiz}</button>
          ) : (
            <p className="text-center text-note text-slate-400">{ui.examGoalRest}</p>
          )}
        </BottomBar>
      ) : null}
      {word ? <DictionarySheet ui={ui} language="en" locale={locale} word={word} title={ui.dictionaryTitle} above onClose={() => setWord(null)} /> : null}
    </ExamLayer>
  );
}
