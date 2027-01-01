"use client";

import { useEffect, useRef, useState } from "react";
import { IconButton, INLINE_BUTTON } from "@/components/Controls";
import type { Pick } from "@/components/reading/Reader";
import { Meaning } from "@/components/scenes/SceneParts";
import { DictNotes } from "@/components/studyMap/DictNotes";
import { TTSButton } from "@/components/TTSButton";
import { useEnglishAnalysisOptional } from "@/contexts/EnglishAnalysisContext";
import type { Locale, UICopy } from "@/lib/copy";
import { fetchSenses } from "@/lib/curriculum/dictionaryLoad";
import { noteComprehension } from "@/lib/learner/comprehensionClient";
import { headOf, loadBook } from "@/lib/reading/lookup";
import { glossIn, type Part, type ReadLine } from "@/lib/reading/reading";
import { dropLine, keepVocabulary, loadVocabulary, saveWithLine, vocabularyKey, type VocabLookupResult, type SavedLine, type VocabSense } from "@/lib/vocabulary";
import { fetchGloss } from "@/lib/vocabGloss";

/** 뜻을 찾은 결과. senses가 비면 못 찾음. */
type Found = { word: string; senses: VocabSense[] };

const unique = (senses: VocabSense[]): VocabSense[] => senses.filter((one, index) => one.gloss && senses.findIndex((other) => other.gloss === one.gloss) === index).slice(0, 4);

/**
 * 누른 낱말의 뜻. 차례: 이 글에 써 둔 주석·낱말 뜻(한국어) → 단어 사전의 뜻 → 서버.
 * 먼저 있는 것을 곧바로 보이고(onFound), 더 찾으면 이어 붙인다.
 */
async function look(line: ReadLine, pick: Pick, locale: Locale, onFound: (found: Found) => void): Promise<void> {
  const note = pick.note === null ? null : line.n![pick.note]!;
  if (note) {
    if (locale === "ko") return onFound({ word: note[0], senses: [{ gloss: note[1] }] });
    const got = await fetchGloss(note[0], locale, "en").catch(() => null);
    return onFound({ word: note[0], senses: got ? (got.senses ?? [{ gloss: got.gloss }]) : [] });
  }
  const here = locale === "ko" ? glossIn(line, pick.form) : null;
  const book = await loadBook().catch(() => null);
  const entry = book && headOf(pick.form, book.bank, book.irregular);
  const word = entry?.word ?? pick.form;
  const known = unique([...(here ? [{ gloss: here }] : []), ...(locale === "ko" && entry?.gloss ? [{ gloss: entry.gloss }] : [])]);
  if (known.length) onFound({ word, senses: known });
  if (here) return;
  const more = entry ? (await fetchSenses("en", locale, entry.word)).map((one) => ({ gloss: one.gloss, ...(one.pos ? { partOfSpeech: one.pos } : {}) })) : [];
  if (more.length) return onFound({ word, senses: unique([...more, ...known]) });
  if (known.length) return;
  const got = await fetchGloss(word, locale, "en").catch(() => null);
  onFound({ word: got?.word ?? word, senses: got ? (got.senses ?? [{ gloss: got.gloss }]) : [] });
}

/** 이 문장을 그 단어의 예문으로 — 단어가 있는 자리와 돌아올 곳까지. */
function savedLine(line: ReadLine, pick: Pick, part: Part): SavedLine {
  const phrase = pick.note === null ? null : line.n![pick.note]![0];
  const start = phrase ? line.t.indexOf(phrase) : pick.at;
  return { text: line.t, mark: [start, start + (phrase ?? pick.form).length], ko: line.k, at: Date.now(), from: { at: "read", id: part.id, s: pick.s, title: part.work.title } };
}

/** 글 위에 겹치는 작은 사전 — 글은 그대로 읽히고, 다른 낱말을 누르면 바뀐다. 책갈피를 누르면 이 문장이 그 단어의 예문으로 남는다. */
export function WordCard({ pick, line, part, ui, locale, onReady, onClose }: { pick: Pick; line: ReadLine; part: Part; ui: UICopy; locale: Locale; onReady: (top: number) => void; onClose: () => void }) {
  const [found, setFound] = useState<Found | null>(null);
  const [entries, setEntries] = useState(loadVocabulary);
  const analysis = useEnglishAnalysisOptional();
  const box = useRef<HTMLDivElement>(null);
  const ready = useRef(onReady);
  useEffect(() => {
    ready.current = onReady;
  }, [onReady]);
  useEffect(() => {
    let live = true;
    void look(line, pick, locale, (got) => live && setFound(got));
    return () => {
      live = false;
    };
  }, [line, pick, locale]);
  useEffect(() => ready.current(box.current!.getBoundingClientRect().top), [found]);

  const note = pick.note === null ? null : line.n![pick.note]!;
  const word = found?.word ?? note?.[0] ?? pick.form;
  const senses = found?.senses ?? [];
  const key = vocabularyKey({ word, languageCode: "en" });
  const saved = entries.some((one) => vocabularyKey(one) === key && one.lines?.some((row) => row.text === line.t));
  const toggle = () => {
    const item: VocabLookupResult = { word, gloss: senses[0]!.gloss, senses, ...(senses[0]!.partOfSpeech ? { partOfSpeech: senses[0]!.partOfSpeech } : {}) };
    const next = saved
      ? dropLine(loadVocabulary(), word, "en", line.t)
      : saveWithLine(loadVocabulary(), item, "en", savedLine(line, pick, part));
    keepVocabulary(next);
    setEntries(next);
    if (!saved) noteComprehension("en", { kind: "save", text: word });
  };

  return (
    <div ref={box} role="dialog" aria-label={word} data-word-card={word} className="absolute inset-x-0 bottom-0 z-10 mx-auto max-h-[55%] w-full max-w-2xl overflow-y-auto rounded-t-2xl border-t border-line bg-surface px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl">
      <div className="flex items-center gap-1">
        <p dir="ltr" lang="en" className="min-w-0 flex-1 text-title font-bold text-ink rtl:text-end">
          {word}
        </p>
        <TTSButton text={word} lang="en-US" ariaLabel={ui.listen} />
        {senses.length ? <IconButton name="bookmark" data-word-save={saved} label={saved ? ui.vocabSaved : ui.vocabSave} onClick={toggle} className={saved ? "[&_path]:fill-current" : ""} /> : null}
        <IconButton name="close" data-word-close label={ui.guideClose} onClick={onClose} />
      </div>
      {found === null ? (
        <p role="status" className="text-chat text-slate-400">{ui.vocabPreviewLoading}</p>
      ) : senses.length ? (
        <p dir="auto" className="text-chat text-ink">{senses.map((one) => one.gloss).join(", ")}</p>
      ) : (
        <p className="text-chat text-slate-400">{ui.readNoMeaning}</p>
      )}
      {note && locale === "ko" ? <p className="mt-1 text-note text-slate-300">{note[2]}</p> : null}
      <div className="mt-3 flex items-start gap-1 border-t border-line pt-2">
        <div className="min-w-0 flex-1 py-2">
          <Meaning text={line.t} ko={line.k} locale={locale} className="text-note text-slate-300" />
        </div>
        <TTSButton text={line.t} lang="en-US" ariaLabel={ui.listen} />
        {analysis ? (
          <button type="button" data-read-analyze onClick={() => analysis.open({ selectedText: line.t, contextSentence: line.t, sourceType: "example", language: "en", intent: "sentence" })} className={`${INLINE_BUTTON} shrink-0 px-2`}>
            {ui.insightAnalyze}
          </button>
        ) : null}
      </div>
      <DictNotes text={line.t} language="en" locale={locale} className="mt-1" />
    </div>
  );
}
