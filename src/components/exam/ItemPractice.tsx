"use client";

import { useRef, useState } from "react";
import { ACT_BUTTON, GoRow, IconButton, LineIcon, ViewTabs } from "@/components/Controls";
import { ExamLayer } from "@/components/exam/TypeMap";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { InlineQuiz } from "@/components/studyMap/InlineQuiz";
import { maybeShowInterstitial } from "@/lib/ads";
import type { UICopy } from "@/lib/copy";
import { byDay } from "@/lib/exam/days";
import { dropSolved, ITEM_GROUPS, itemsOf, lastSolved, lineOf, noteSolved, pickItem, questionOf, readSolved, type ItemExam } from "@/lib/exam/items";
import { typeName, type ExamNext, type ExamScreen } from "@/lib/exam/kit";

/** 고르기·순서 맞추기로 푸는 시험의 전체 화면 풀기와 기록. 문제 화면은 퀴즈와 같은 것(InlineQuiz). */

/** 한 번에 이만큼 풀면 끝 화면, 이어서 하기로 계속. */
const ROUND = 5;
type Done = { id: string; right: boolean };

export function itemNext(exam: ItemExam): ExamNext | null {
  const item = pickItem(itemsOf(exam), readSolved(exam));
  return item ? { itemId: item.id, typeId: item.type, text: lineOf(item) } : null;
}

/** onDelete — 기록에서 연 문제를 답하기 전에만 지울 수 있다(답하면 새 기록). */
export function ItemPractice({ exam, ui, locale, itemId, typeId, onClose, onDelete }: ExamScreen & { exam: ItemExam; itemId?: string; typeId?: string; onDelete?: () => void }) {
  const items = itemsOf(exam);
  const first = useRef(itemId);
  const [done, setDone] = useState<Done[]>([]);
  const [answered, setAnswered] = useState(false);
  const ended = useRef(false);
  const make = () => {
    const item = items.find((one) => one.id === first.current) ?? pickItem(items, readSolved(exam), typeId);
    first.current = undefined;
    return item ? { questions: [questionOf(item, locale)], keys: [item.id] } : null;
  };
  const close = () => {
    if (ended.current) void maybeShowInterstitial("quizEnd");
    onClose();
  };
  const name = typeId ? typeName(ITEM_GROUPS[exam], typeId, locale) : (ui[exam === "toeic" ? "examToeic" : "examToefl"] as string);
  return (
    <ExamLayer title={name} close={ui.billingClose} onClose={close}>
      <InlineQuiz
        ui={ui}
        locale={locale}
        language="en"
        resetKey={`${exam}-${typeId ?? ""}`}
        make={make}
        round={ROUND}
        plain
        onResult={({ key, correct }) => {
          noteSolved(exam, key, correct);
          setAnswered(true);
          setDone((now) => [...now, { id: key, right: correct }]);
        }}
        empty={null}
        adKey={`exam-${exam}`}
        renderEnd={(end) => (
          <End
            ui={ui}
            exam={exam}
            done={done}
            onShown={(shown) => {
              ended.current = shown;
            }}
            onContinue={() => {
              ended.current = false;
              setDone([]);
              end.onContinue();
            }}
          />
        )}
      />
      {onDelete && !answered ? <IconButton name="trash" data-exam-solved-delete label={ui.delete} onClick={onDelete} className="mt-8 self-end" /> : null}
    </ExamLayer>
  );
}

function End({ ui, exam, done, onShown, onContinue }: { ui: UICopy; exam: ItemExam; done: readonly Done[]; onShown: (shown: boolean) => void; onContinue: () => void }) {
  return (
    <div
      data-exam-end
      ref={(node) => {
        if (node) onShown(true);
      }}
      className="flex flex-col gap-5"
    >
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
      <button type="button" data-exam-continue onClick={onContinue} className={ACT_BUTTON}>{ui.mapContinue}</button>
      {/* 시험 문제를 한 판 푼 끝 화면, 버튼 아래 네이티브 하나. */}
      <NativeAdSlot feedId="results" slotKey="exam-end" spaced />
    </div>
  );
}

/** 답을 넣은 문장 — 넣은 답만 초록. */
function Solved({ exam, id }: { exam: ItemExam; id: string }) {
  const item = itemsOf(exam).find((one) => one.id === id);
  if (!item) return null;
  const [before, after] = "options" in item ? item.text.split("____") : [item.text];
  return (
    <span lang="en" dir="ltr" className="line-clamp-3 min-w-0 flex-1 text-chat font-normal leading-relaxed text-ink">
      {before}
      {after !== undefined && "options" in item ? <><b className="font-semibold text-good">{item.options[item.answer]}</b>{after}</> : null}
    </span>
  );
}

/** 기록 — 푼 문제를 새것부터, [전체 | 틀린 문제]. 누르면 그 문제를 다시 푼다. */
export function ItemPast({ exam, ui, locale, onClose }: ExamScreen & { exam: ItemExam }) {
  const [wrongOnly, setWrongOnly] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const solved = lastSolved(readSolved(exam)).filter((one) => itemsOf(exam).some((item) => item.id === one.id));
  const shown = solved.filter((one) => !wrongOnly || !one.right);
  if (open) return <ItemPractice exam={exam} ui={ui} locale={locale} itemId={open} onClose={() => setOpen(null)} onDelete={() => { dropSolved(exam, open); setOpen(null); }} />;
  return (
    <ExamLayer title={ui.examPast} close={ui.billingClose} onClose={onClose}>
      <ViewTabs mark="exam-past" label={ui.examPast} value={wrongOnly ? "wrong" : "all"} tabs={[{ id: "all", name: ui.filterAll }, { id: "wrong", name: ui.examWrong }]} onPick={(id) => setWrongOnly(id === "wrong")} />
      {shown.length ? (
        byDay(shown, locale).map(([day, list]) => (
          <section key={day}>
            <h2 className="text-note text-slate-400">{day}</h2>
            {list.map((one) => <GoRow key={one.id} label={<Solved exam={exam} id={one.id} />} data-exam-solved={one.id} onClick={() => setOpen(one.id)} />)}
          </section>
        ))
      ) : (
        <p className="py-8 text-center text-note text-slate-400">{ui.examPastEmpty}</p>
      )}
    </ExamLayer>
  );
}
