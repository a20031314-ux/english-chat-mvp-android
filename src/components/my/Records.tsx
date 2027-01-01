"use client";

import { useState, type ReactNode } from "react";
import { CallRow } from "@/components/CallList";
import { GoRow, INLINE_BUTTON, LineIcon, ViewTabs, type LineIconName } from "@/components/Controls";
import { Plain } from "@/components/exam/opic/ExamParts";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { DictionaryBoard } from "@/components/studyMap/DictionaryScreen";
import { SearchFieldIcon } from "@/components/TabIcons";
import type { Locale, UICopy } from "@/lib/copy";
import type { ExamId } from "@/lib/exams";
import { daysOf, findRecords, newest, RECORD_KINDS, type RecordEntry, type RecordKind } from "@/lib/myRecords";
import type { SavedConversation } from "@/lib/roleplay/saved";
import { stillOf } from "@/lib/scenes/scenes";
import { studiedDay } from "@/lib/studied";

/** 기록 하나를 여는 곳. */
export type Open =
  | { at: "script"; id: string }
  | { at: "past"; exam: ExamId; id?: string; wrong?: boolean; day?: number }
  | { at: "call"; id: string }
  | { at: "clip"; id: string }
  | { at: "read"; id: string }
  | { at: "word"; id: string }
  | { at: "words" };
export type MyRecord = RecordEntry<Open>;

export const KIND_ICON: Record<RecordKind, LineIconName> = { exam: "cap", script: "script", call: "phone", clip: "film", read: "book", word: "bookmark" };
export type View = "all" | RecordKind;

/** 처음에 보이는 수 — 더 있으면 [더 보기]. */
const SHOWN = 40;
/** 시험마다 먼저 보이는 기록 수. */
const LATEST = 3;
/** 사전 위에 먼저 보이는 저장한 단어 수. */
const WORDS = 5;

/**
 * MY의 목록 — 종류 아이콘 한 줄(있는 것만, 단어 칸은 사전이 들어 있어 늘) 아래에 기록. 전체는 날짜순, 나머지는 그 종류에 맞는 모양.
 */
export function Records({ ui, locale, language, records, calls, exams, wrong, view, onView, onOpen }: { ui: UICopy; locale: Locale; language: string; records: readonly MyRecord[]; calls: readonly SavedConversation[]; /** 기록이 있는 시험, 이름과 함께. */ exams: readonly { id: ExamId; name: string }[]; /** 틀린 문제가 있는 시험. */ wrong: ReadonlySet<ExamId>; view: View; onView: (view: View) => void; onOpen: (open: Open) => void }) {
  const [more, setMore] = useState(false);
  const names: Record<RecordKind, string> = { exam: ui.examTitle, script: ui.opicMyScript, call: ui.callRecordsTitle, clip: ui.homeTabVideo, read: ui.discoverTypeReading, word: ui.vocabSavedTitle };
  const kinds = RECORD_KINDS.filter((kind) => kind === "word" || records.some((one) => one.kind === kind));
  // 보던 종류의 마지막 기록을 지웠으면 전체로.
  const now = view === "all" || kinds.includes(view) ? view : "all";
  const list = newest(records.filter((one) => one.kind === now));
  const until = more ? Infinity : now === "word" ? WORDS : SHOWN;
  const shown = list.slice(0, until);
  const days = now === "all" ? daysOf(records) : [];
  const cards = days.flatMap((day) => day.list);

  return (
    <>
      <div className="-mt-3"><ViewTabs mark="my-view" label={ui.homeTabMy} value={now} tabs={[{ id: "all", name: ui.filterAll, icon: "record" }, ...kinds.map((kind) => ({ id: kind, name: names[kind], icon: KIND_ICON[kind] }))]} onPick={(id) => { setMore(false); onView(id as View); }} /></div>
      <h2 className="sr-only">{now === "all" ? ui.filterAll : names[now]}</h2>
      <div data-my-list={now} className="flex flex-col gap-4">
        {days.filter((day) => cards.indexOf(day.list[0]!) < until).map((day) => (
          <section key={day.at} className="flex flex-col gap-2">
            <h3 className="text-note text-slate-400">{studiedDay(day.at, locale)}</h3>
            {day.list.filter((one) => cards.indexOf(one) < until).map((one) => <RecordCard key={one.key} one={one} language={language} onOpen={onOpen} />)}
          </section>
        ))}
        {now === "exam" ? exams.map((exam) => {
          const rows = daysOf(list.filter((one) => one.group === exam.id)).flatMap((day) => day.list);
          return (
            <section key={exam.id}>
              <h3 className="text-note text-slate-400">{exam.name}</h3>
              {wrong.has(exam.id) ? <GoRow data-my-wrong={exam.id} label={ui.examWrong} onClick={() => onOpen({ at: "past", exam: exam.id, wrong: true })} /> : null}
              {rows.slice(0, LATEST).map((one) => <GoRow key={one.key} data-my-record={one.key} label={<Two title={one.title} sub={studiedDay(one.at, locale)} />} onClick={() => onOpen(one.open)} />)}
              {rows.length > LATEST ? <GoRow data-my-all={exam.id} label={ui.examPast} onClick={() => onOpen({ at: "past", exam: exam.id })} /> : null}
            </section>
          );
        }) : null}
        {now === "script" ? [...new Set(list.map((one) => one.group!))].map((group) => (
          <section key={group}>
            <h3 className="text-note text-slate-400">{group}</h3>
            {list.filter((one) => one.group === group).map((one) => <GoRow key={one.key} data-my-record={one.key} label={<Two title={one.title === group ? one.sub! : one.title} foreign={one.title === group} sub={one.title === group ? undefined : one.sub} subForeign language={language} />} onClick={() => onOpen(one.open)} />)}
          </section>
        )) : null}
        {now === "call" ? <ol>{calls.map((call) => <CallRow key={call.id} call={call} ui={ui} locale={locale} onLeave={() => undefined} />)}</ol> : null}
        {now === "clip" ? (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
            {shown.map((one) => (
              <li key={one.key}>
                <button type="button" data-my-record={one.key} onClick={() => onOpen(one.open)} className="block w-full text-start hover:text-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={stillOf(one.key.slice(2))} alt="" loading="lazy" className="aspect-video w-full rounded-xl object-cover" />
                  <span lang={language} dir="auto" className={`mt-2 block text-chat font-semibold text-ink ${SIDE}`}>{one.title}</span>
                  {one.at ? <span className="text-note text-slate-400">{studiedDay(one.at, locale)}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {(now === "word" || now === "read") && shown.length ? (
          <div>
            {shown.map((one) => <GoRow key={one.key} data-my-record={one.key} label={<Two title={one.title} foreign sub={one.sub} language={language} />} onClick={() => onOpen(one.open)} />)}
          </div>
        ) : null}
        {(now === "all" ? cards : now === "clip" || now === "word" || now === "read" ? list : []).length > until ? <button type="button" data-my-more onClick={() => setMore(true)} className={`${INLINE_BUTTON} self-center`}>{ui.discoverMore}</button> : null}
        {/* 저장한 단어가 먼저, 그 아래 사전. */}
        {now === "word" ? <div className={list.length ? "mt-4" : ""}><DictionaryBoard ui={ui} language={language} locale={locale} /></div> : null}
      </div>
    </>
  );
}

/** 영어 글도 앱 언어가 쓰이는 쪽에 붙인다 — 이름과 그 아래 줄이 갈라지지 않게. */
const SIDE = "text-left rtl:text-right";

function Two({ title, sub, foreign = false, subForeign = false, language }: { title: string; sub?: ReactNode; foreign?: boolean; subForeign?: boolean; language?: string }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span lang={foreign ? language : undefined} dir="auto" className={`line-clamp-2 ${SIDE}`}>{title}</span>
      {sub ? <span lang={subForeign ? language : undefined} dir="auto" className={`truncate text-note font-normal text-slate-400 ${SIDE}`}>{sub}</span> : null}
    </span>
  );
}

/** 기록 하나 — 종류 아이콘, 이름, 그 아래 한 줄. */
function RecordCard({ one, language, onOpen }: { one: RecordEntry<Open>; language: string; onOpen: (open: Open) => void }) {
  return (
    <button type="button" data-my-record={one.key} data-kind={one.kind} onClick={() => onOpen(one.open)} className="flex min-h-17 w-full items-center gap-4 rounded-2xl bg-surface-raised px-4 py-3 text-chat font-semibold text-ink hover:bg-white/10">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 text-slate-300"><LineIcon name={KIND_ICON[one.kind]} /></span>
      <Two title={one.title} foreign={one.foreign} sub={one.sub} language={language} />
    </button>
  );
}

/** 모든 기록에서 찾기 — 제목뿐 아니라 통화 대본 · 답 · 문제 · 단어의 뜻까지. */
export function RecordSearch({ ui, language, records, onOpen, onClose }: { ui: UICopy; language: string; records: readonly MyRecord[]; onOpen: (open: Open) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const hits = findRecords(records, query);
  return (
    <FullScreenLayer>
      <Plain title={ui.vocabSearchCta} back={ui.guideClose} onBack={onClose}>
        <form role="search" className="relative" onSubmit={(event) => event.preventDefault()}>
          <input autoFocus dir="auto" data-my-search value={query} aria-label={ui.vocabSearchCta} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(event) => setQuery(event.target.value)} className="h-12 w-full rounded-xl bg-surface-raised pe-3 ps-10 text-chat text-ink outline-none" />
          <SearchFieldIcon />
        </form>
        {hits.length ? (
          <div className="flex flex-col gap-2">{hits.map((one) => <RecordCard key={one.key} one={one} language={language} onOpen={onOpen} />)}</div>
        ) : query.trim() ? (
          <p className="py-8 text-center text-note text-slate-400">{ui.dictionaryEmpty}</p>
        ) : null}
      </Plain>
    </FullScreenLayer>
  );
}
