"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LEARNED_TEXT, LearnedMark, LineIcon, ViewTabs } from "@/components/Controls";
import { Plain } from "@/components/exam/opic/ExamParts";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { DictionaryHits, DictionarySheet, useDictionary } from "@/components/studyMap/Dictionary";
import { SearchFieldIcon } from "@/components/TabIcons";
import { openLesson } from "@/lib/appIntents";
import type { UICopy } from "@/lib/copy";
import { GRAMMAR_GROUPS, grammarBook, type GrammarGroup } from "@/lib/curriculum/grammarBook/en";
import { useLearned } from "@/lib/curriculum/learned";
import { glossFor } from "@/lib/curriculum/stageScripts";
import { topicNames } from "@/lib/curriculum/topicNames";
import { EXTENDED_STAGE, POS_GROUPS, posGroup, TOPICS, wordKey } from "@/lib/curriculum/vocabBank";

/**
 * 사전 — MY의 저장한 단어 칸에 펼쳐 둔, 둘러보고 찾는 자리. 예전 Languagebank의 모양(사용자 2027-01-01 "사전은 예전에 정리된 ui가 있었을텐데").
 * 단어 · 표현 · 문법 카드(전체 개수와 단계 막대) → 주제(품사 · 문법 종류) × 단계 표 → 고른 칸의 낱말 칩. 찾기 하나로 셋 다.
 * 개수와 단계는 사전에 든 것의 크기일 뿐이고, 학습한 양이나 실력은 재지 않는다. 한 번 학습한 칩에는 표시(curriculum/learned.ts).
 */
type Part = "word" | "phrase" | "grammar";
type Axis = "topic" | "pos";
type Item = { key: string; name: string; word?: string; stage: number; topic: string; pos: string };
type Pick = { row: string | null; stage: number | null };

/** 요소 색(bankTone PartMark와 같은 색) — 막대와 표의 칸. */
const TONE: Record<Part, { text: string; bar: string; cell: string }> = {
  word: { text: "text-part-word", bar: "bg-part-word/30", cell: "bg-part-word/10" },
  phrase: { text: "text-part-expression", bar: "bg-part-expression/30", cell: "bg-part-expression/10" },
  grammar: { text: "text-part-grammar", bar: "bg-part-grammar/30", cell: "bg-part-grammar/10" },
};
const count = (items: readonly Item[]) => items.length.toLocaleString("en-US");
const stagesOf = (items: readonly Item[]) => Array.from({ length: EXTENDED_STAGE }, (_, i) => i + 1).filter((stage) => items.some((one) => one.stage === stage));

/** 막대 아래와 표 머리의 좁은 자리 — 확장의 이름이 긴 앱 언어(러시아어 등)는 5+. */
const shortStage = (ui: UICopy, stage: number) => (stage < EXTENDED_STAGE ? String(stage) : ui.lbExtended.length > 6 ? "5+" : ui.lbExtended);

type Common = { ui: UICopy; language: string; locale: string };

export function DictionaryBoard({ ui, language, locale }: Common) {
  const entries = useDictionary(language);
  const [query, setQuery] = useState("");
  const [word, setWord] = useState<string | null>(null);
  const [open, setOpen] = useState<{ part: Part; stage: number | null } | null>(null);
  const items = useMemo((): Record<Part, Item[]> => {
    const all = (entries ?? []).map((one): Item => ({ key: wordKey(one.word), name: one.word, word: one.word, stage: one.stage, topic: one.topic ?? "function", pos: posGroup(one.pos) }));
    const phrases = new Set((entries ?? []).filter((one) => one.pos === "phrase").map((one) => one.word));
    return {
      word: all.filter((one) => !phrases.has(one.name)),
      phrase: all.filter((one) => phrases.has(one.name)),
      grammar: entries ? grammarBook(language).map((one) => ({ key: one.key, name: glossFor(one.name, locale), stage: one.stage, topic: one.group, pos: "" })) : [],
    };
  }, [entries, language, locale]);
  const names: Record<Part, string> = { word: ui.partVocab, phrase: ui.partExpression, grammar: ui.partGrammar };
  const stageName = (stage: number) => (stage === EXTENDED_STAGE ? ui.lbExtended : String(stage));
  const finder = (
    <form role="search" className="relative" onSubmit={(event) => event.preventDefault()}>
      <input
        dir="auto"
        data-dictionary-search
        value={query}
        aria-label={ui.dictionarySearch}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => setQuery(event.target.value)}
        className="h-12 w-full rounded-xl bg-surface-raised pe-3 ps-10 text-chat text-ink outline-none"
      />
      <SearchFieldIcon />
    </form>
  );
  const hits = query.trim() ? <DictionaryHits ui={ui} language={language} locale={locale} entries={entries} query={query} onWord={(entry) => setWord(entry.word)} /> : null;
  const close = () => {
    setOpen(null);
    setQuery("");
  };

  return (
    <section data-dictionary className="flex flex-col gap-4">
      <h3 className="text-title font-bold text-ink">{ui.dictionaryTitle}</h3>
      {finder}
      {hits ?? (["word", "phrase", "grammar"] as const).map((part) => {
        const all = items[part];
        if (!all.length) return null;
        return (
          <div key={part} data-dictionary-part={part} className="rounded-2xl bg-surface-raised px-4 pb-3 pt-1">
            <button type="button" onClick={() => setOpen({ part, stage: null })} className="flex min-h-12 w-full items-center gap-2 text-start">
              <span className={`flex-1 text-chat font-bold ${TONE[part].text}`}>{names[part]}</span>
              <bdi className="text-title font-bold text-ink">{count(all)}</bdi>
              <LineIcon name="go" className="size-5 text-slate-400" />
            </button>
            <div className="flex gap-1">
              {stagesOf(all).map((stage) => {
                const some = all.filter((one) => one.stage === stage);
                return (
                  <button
                    key={stage}
                    type="button"
                    data-dictionary-stage={stage}
                    aria-label={`${names[part]} ${ui.dictionaryStage.replace("{n}", stageName(stage))} ${count(some)}`}
                    onClick={() => setOpen({ part, stage })}
                    className="flex min-w-10 flex-col items-center gap-0.5 text-note text-slate-400"
                    style={{ flexGrow: some.length, flexBasis: 0 }}
                  >
                    <span className={`mb-1 block h-9 w-full rounded-lg ${TONE[part].bar}`} />
                    <span>{shortStage(ui, stage)}</span>
                    <bdi className="text-slate-300">{count(some)}</bdi>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      {open ? (
        <FullScreenLayer>
          <Plain title={ui.dictionaryTitle} back={ui.guideClose} onBack={close}>
            {finder}
            {hits ?? <Shelf key={open.part} ui={ui} language={language} part={open.part} name={names[open.part]} items={items[open.part]} first={open.stage} stageName={stageName} onAll={close} onWord={setWord} />}
          </Plain>
        </FullScreenLayer>
      ) : null}
      {word ? <DictionarySheet ui={ui} language={language} locale={locale} word={word} back={false} onClose={() => setWord(null)} /> : null}
    </section>
  );
}

/** 카드 하나를 연 화면 — 위치 줄(묶음이 길어도 맨 위에 남음) · [주제 | 품사] · 표. 칸을 누르면 그 묶음, 줄 이름은 그 줄 전체, 단계 숫자는 그 단계 전체. */
function Shelf({ ui, language, part, name, items, first, stageName, onAll, onWord }: { ui: UICopy; language: string; part: Part; name: string; items: readonly Item[]; first: number | null; stageName: (stage: number) => string; onAll: () => void; onWord: (word: string) => void }) {
  const [axis, setAxis] = useState<Axis>("topic");
  const [pick, setPick] = useState<Pick>({ row: null, stage: first });
  const bundle = useRef<HTMLDivElement>(null);
  const chosen = pick.row !== null || pick.stage !== null;
  // 표가 화면보다 길어 고른 묶음이 아래에 숨는다 — 고르면 그 묶음으로 내려간다.
  useEffect(() => {
    if (chosen) bundle.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [chosen, pick]);
  const kinds: Record<GrammarGroup, string> = {
    form: ui.gramForm, noun: ui.gramNoun, tense: ui.gramTense, modal: ui.gramModal, verb: ui.gramVerb, verbal: ui.gramVerbal,
    prep: ui.gramPrep, conj: ui.gramConj, clause: ui.gramClause, compare: ui.gramCompare, ask: ui.gramAsk, stress: ui.gramStress,
  };
  const rowNames: Record<string, string> = part === "grammar" ? kinds : axis === "pos" ? { noun: ui.posNoun, verb: ui.posVerb, adj: ui.posAdj, adv: ui.posAdv, function: ui.posFunction } : topicNames(ui);
  const order: readonly string[] = part === "grammar" ? GRAMMAR_GROUPS : axis === "pos" ? POS_GROUPS : TOPICS;
  const rows = order.filter((id) => items.some((one) => one[axis] === id));
  const stages = stagesOf(items);
  const shown = chosen ? items.filter((one) => (pick.row === null || one[axis] === pick.row) && (pick.stage === null || one.stage === pick.stage)) : [];
  const place = [pick.stage === null ? "" : ui.dictionaryStage.replace("{n}", stageName(pick.stage)), pick.row === null ? "" : rowNames[pick.row]].filter(Boolean).join(" · ");
  const lit = (on: boolean) => (on ? "bg-pick text-canvas" : "");
  const crumb = "min-h-11 text-slate-400 hover:text-ink";
  const go = <LineIcon name="go" className="size-4 text-slate-500" />;
  return (
    <>
      <nav aria-label={ui.dictionaryTitle} data-dictionary-path className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-x-1.5 bg-canvas px-4 py-1 text-chat">
        <button type="button" onClick={onAll} className={crumb}>{ui.vocabByAll}</button>
        {go}
        {chosen ? <button type="button" onClick={() => setPick({ row: null, stage: null })} className={crumb}>{name}</button> : <span className="font-semibold text-ink">{name}</span>}
        {chosen ? <>{go}<span className="font-semibold text-ink">{place}</span></> : null}
      </nav>
      {part === "word" ? (
        <ViewTabs label={name} value={axis} tabs={[{ id: "topic", name: ui.vocabByTopic }, { id: "pos", name: ui.vocabByPos }]} onPick={(next) => { setAxis(next); setPick({ row: null, stage: null }); }} mark="dictionary-axis" />
      ) : null}
      <div className="grid gap-1" style={{ gridTemplateColumns: `minmax(0, 6rem) repeat(${stages.length}, minmax(0, 1fr))` }}>
        <span />
        {stages.map((stage) => (
          <button key={stage} type="button" onClick={() => setPick({ row: null, stage })} className={`min-h-9 overflow-hidden rounded-lg text-note ${lit(pick.stage === stage && pick.row === null) || "text-slate-400"}`}>
            {shortStage(ui, stage)}
          </button>
        ))}
        {rows.map((row) => (
          <div key={row} className="contents">
            <button type="button" data-dictionary-group={row} onClick={() => setPick({ row, stage: null })} className={`min-h-11 rounded-lg px-1 text-start text-note leading-tight break-keep wrap-anywhere ${lit(pick.row === row && pick.stage === null) || "text-slate-300"}`}>
              {rowNames[row]}
            </button>
            {stages.map((stage) => {
              const n = items.filter((one) => one[axis] === row && one.stage === stage);
              return n.length ? (
                <button key={stage} type="button" data-dictionary-cell={`${row}:${stage}`} aria-label={`${rowNames[row]} ${ui.dictionaryStage.replace("{n}", stageName(stage))} ${count(n)}`} onClick={() => setPick({ row, stage })} className={`min-h-11 rounded-lg text-chat font-semibold ${lit(pick.row === row && pick.stage === stage) || `text-ink ${TONE[part].cell}`}`}>
                  <bdi>{count(n)}</bdi>
                </button>
              ) : (
                <span key={stage} />
              );
            })}
          </div>
        ))}
      </div>
      {chosen ? (
        <div ref={bundle} className="scroll-mt-14 pt-2">
          <Chips key={`${axis}.${pick.row}.${pick.stage}`} ui={ui} language={language} items={shown} foreign={part !== "grammar"} onOpen={(one) => (one.word ? onWord(one.word) : openLesson({ language, key: one.key }))} />
        </div>
      ) : null}
    </>
  );
}

const PAGE = 200;

/** 고른 묶음의 낱말 · 표현 · 문법 칩 — 많이 쓰는 차례. 끝에 닿을 때마다 이어서 그린다(확장 단계는 수천 개). */
function Chips({ ui, language, items, foreign, onOpen }: { ui: UICopy; language: string; items: readonly Item[]; foreign: boolean; onOpen: (item: Item) => void }) {
  const learned = useLearned(language);
  const [upto, setUpto] = useState(PAGE);
  const end = useRef<HTMLDivElement>(null);
  const more = upto < items.length;
  useEffect(() => {
    if (!more || !end.current) return;
    const watch = new IntersectionObserver((seen) => seen.some((one) => one.isIntersecting) && setUpto((now) => now + PAGE), { rootMargin: "800px" });
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [more, upto]);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {items.slice(0, upto).map((one) => {
          const done = learned(one.key);
          return (
            <button key={one.key} type="button" data-dictionary-row={one.word ?? one.key} onClick={() => onOpen(one)} className={`inline-flex min-h-11 items-center gap-2 rounded-xl bg-surface-raised px-3 text-start text-chat hover:bg-white/10 ${done ? LEARNED_TEXT : "text-ink"}`}>
              {done ? <LearnedMark small label={ui.learnedMark} /> : null}
              <bdi lang={foreign ? language : undefined} dir="auto">{one.name}</bdi>
            </button>
          );
        })}
      </div>
      {more ? <div ref={end} /> : null}
    </>
  );
}
