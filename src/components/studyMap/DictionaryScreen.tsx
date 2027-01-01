"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GoRow, ViewTabs } from "@/components/Controls";
import { Plain } from "@/components/exam/opic/ExamParts";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { DictionaryHits, DictionaryRow, DictionarySheet, useDictionary, useShortMeanings } from "@/components/studyMap/Dictionary";
import { SearchFieldIcon } from "@/components/TabIcons";
import { openLesson } from "@/lib/appIntents";
import type { UICopy } from "@/lib/copy";
import type { DictEntry } from "@/lib/curriculum/dictionary";
import { GRAMMAR_GROUPS, grammarBook, type GrammarGroup } from "@/lib/curriculum/grammarBook/en";
import { useLearned } from "@/lib/curriculum/learned";
import { glossFor } from "@/lib/curriculum/stageScripts";
import { topicNames } from "@/lib/curriculum/topicNames";
import { TOPICS, wordKey } from "@/lib/curriculum/vocabBank";

/**
 * 사전 — 둘러보고 찾는 곳(사용자 2027-01-01 "표현, 문법도 사전에 추가해줘"). 단어 · 표현 · 문법 세 칸, 찾기 하나로 셋 다.
 * 찾지 않아도 볼 수 있게 단어와 표현은 주제별, 문법은 종류별. 고른 줄은 목록 위에 겹쳐 열려, 닫으면 보던 자리 그대로다.
 * 한 번 학습한 줄에는 표시(curriculum/learned.ts). 개수·단계는 두지 않는다.
 */
type Part = "word" | "phrase" | "grammar";
type Group = { part: Part; id: string };

export function DictionaryScreen({ ui, language, locale, onClose }: { ui: UICopy; language: string; locale: string; onClose: () => void }) {
  const entries = useDictionary(language);
  const [part, setPart] = useState<Part>("word");
  const [group, setGroup] = useState<Group | null>(null);
  const [query, setQuery] = useState("");
  const [word, setWord] = useState<string | null>(null);
  const grammar = grammarBook(language);
  const topics = topicNames(ui);
  const kinds: Record<GrammarGroup, string> = {
    form: ui.gramForm, noun: ui.gramNoun, tense: ui.gramTense, modal: ui.gramModal, verb: ui.gramVerb, verbal: ui.gramVerbal,
    prep: ui.gramPrep, conj: ui.gramConj, clause: ui.gramClause, compare: ui.gramCompare, ask: ui.gramAsk, stress: ui.gramStress,
  };
  const of = (which: Part) => (entries ?? []).filter((one) => (one.pos === "phrase") === (which === "phrase"));
  const rows = part === "grammar"
    ? GRAMMAR_GROUPS.map((id) => ({ id: id as string, name: kinds[id] }))
    : TOPICS.filter((id) => of(part).some((one) => one.topic === id)).map((id) => ({ id: id as string, name: topics[id] }));
  const tabs = [
    { id: "word" as const, name: ui.partVocab },
    ...(of("phrase").length ? [{ id: "phrase" as const, name: ui.partExpression }] : []),
    ...(grammar.length ? [{ id: "grammar" as const, name: ui.partGrammar }] : []),
  ];
  const openWord = (entry: DictEntry) => setWord(entry.word);

  return (
    <FullScreenLayer>
      {group ? (
        <Plain title={group.part === "grammar" ? kinds[group.id as GrammarGroup] : topics[group.id as keyof typeof topics]} back={ui.guideClose} inner onBack={() => setGroup(null)}>
          {group.part === "grammar" ? (
            <GrammarRows ui={ui} language={language} locale={locale} group={group.id} />
          ) : (
            <WordRows ui={ui} language={language} locale={locale} entries={entries} phrases={group.part === "phrase"} topic={group.id} onWord={openWord} />
          )}
        </Plain>
      ) : (
        <Plain title={ui.dictionaryTitle} back={ui.guideClose} onBack={onClose}>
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
          {query.trim() ? (
            <DictionaryHits ui={ui} language={language} locale={locale} entries={entries} query={query} onWord={openWord} />
          ) : (
            <>
              {tabs.length > 1 ? <ViewTabs label={ui.dictionaryTitle} value={part} tabs={tabs} onPick={setPart} mark="dictionary-tab" /> : null}
              <div className="flex flex-col">
                {rows.map((row) => <GoRow key={row.id} data-dictionary-group={row.id} label={row.name} onClick={() => setGroup({ part, id: row.id })} />)}
              </div>
              {/* 사전 첫 화면의 주제 목록 맨 아래 네이티브 하나. */}
              <NativeAdSlot feedId="dictionary" slotKey="dictionary-end" spaced />
            </>
          )}
        </Plain>
      )}
      {word ? <DictionarySheet ui={ui} language={language} locale={locale} word={word} back={false} onClose={() => setWord(null)} /> : null}
    </FullScreenLayer>
  );
}

function GrammarRows({ ui, language, locale, group }: { ui: UICopy; language: string; locale: string; group: string }) {
  const learned = useLearned(language);
  return (
    <div className="flex flex-col">
      {grammarBook(language).filter((one) => one.group === group).map((one) => (
        <DictionaryRow key={one.key} ui={ui} locale={locale} data-dictionary-row={one.key} name={glossFor(one.name, locale)} learned={learned(one.key)} onClick={() => openLesson({ language, key: one.key })} />
      ))}
    </div>
  );
}

const PAGE = 60;

/** 한 주제의 단어나 표현 — 많이 쓰는 차례. 끝에 닿을 때마다 이어서 그린다(많은 주제는 이천 줄 가까이). */
function WordRows({ ui, language, locale, entries, phrases, topic, onWord }: { ui: UICopy; language: string; locale: string; entries: readonly DictEntry[] | null; phrases: boolean; topic: string; onWord: (entry: DictEntry) => void }) {
  const learned = useLearned(language);
  const all = useShortMeanings(entries, language, locale);
  const shaped = useMemo(() => (all ?? []).filter((one) => one.topic === topic && (one.pos === "phrase") === phrases), [all, topic, phrases]);
  const [upto, setUpto] = useState(PAGE);
  const end = useRef<HTMLDivElement>(null);
  const more = upto < shaped.length;
  useEffect(() => {
    if (!more || !end.current) return;
    const watch = new IntersectionObserver((seen) => seen.some((one) => one.isIntersecting) && setUpto((now) => now + PAGE), { rootMargin: "800px" });
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [more, upto]);
  return (
    <div className="flex flex-col">
      {shaped.slice(0, upto).map((one) => (
        <DictionaryRow key={one.word} ui={ui} locale={locale} data-dictionary-row={one.word} name={one.word} lang={language} gloss={one.gloss} learned={learned(wordKey(one.word))} onClick={() => onWord(one)} />
      ))}
      {more ? <div ref={end} /> : null}
    </div>
  );
}
