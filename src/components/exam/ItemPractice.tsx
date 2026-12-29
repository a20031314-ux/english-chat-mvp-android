"use client";

import { useRef, useState } from "react";
import { ExamLayer } from "@/components/exam/TypeMap";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { InlineQuiz } from "@/components/studyMap/InlineQuiz";
import { maybeShowInterstitial } from "@/lib/ads";
import type { UICopy } from "@/lib/copy";
import { ITEM_GROUPS, itemsOf, lastSolved, lineOf, noteSolved, pickItem, questionOf, readSolved, type ItemExam } from "@/lib/exam/items";
import { typeName, type ExamNext, type ExamScreen } from "@/lib/exam/kit";

/** 고르기·순서 맞추기로 푸는 시험의 전체 화면 풀기와 지난 결과. 문제 화면은 퀴즈와 같은 것(InlineQuiz). */

/** 한 번에 이만큼 풀면 끝 화면, 이어서 하기로 계속. */
const ROUND = 5;
type Done = { id: string; right: boolean };

export function itemNext(exam: ItemExam): ExamNext | null {
  const item = pickItem(itemsOf(exam), readSolved(exam));
  return item ? { itemId: item.id, typeId: item.type, text: lineOf(item) } : null;
}

export function ItemPractice({ exam, ui, locale, itemId, typeId, onClose }: ExamScreen & { exam: ItemExam; itemId?: string; typeId?: string }) {
  const items = itemsOf(exam);
  const first = useRef(itemId);
  const [done, setDone] = useState<Done[]>([]);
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
            onClose={close}
            onContinue={() => {
              ended.current = false;
              setDone([]);
              end.onContinue();
            }}
          />
        )}
      />
    </ExamLayer>
  );
}

function End({ ui, exam, done, onShown, onClose, onContinue }: { ui: UICopy; exam: ItemExam; done: readonly Done[]; onShown: (shown: boolean) => void; onClose: () => void; onContinue: () => void }) {
  return (
    <div
      data-exam-end
      ref={(node) => {
        if (node) onShown(true);
      }}
      className="flex flex-col gap-5"
    >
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
  const text = "options" in item ? item.text.replace("____", item.options[item.answer]!) : item.text;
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
