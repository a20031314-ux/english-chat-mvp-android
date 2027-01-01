"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { UICopy } from "@/lib/copy";
import type { EnglishAnalysisSession } from "@/hooks/useEnglishAnalysis";
import { EXPRESSION_MARK, GoRow, IconButton } from "@/components/Controls";
import { TTSButton } from "@/components/TTSButton";
import { VocabWordPanel } from "@/components/VocabWordPreview";
import { useEnglishAnalysisOptional } from "@/contexts/EnglishAnalysisContext";
import { useLearningLanguageOptional } from "@/contexts/LearningLanguageContext";
import { useVocabPreviewOptional } from "@/contexts/VocabPreviewContext";
import { isSameAnalysisSpan } from "@/lib/englishAnalysis";
import { locateUnits } from "@/lib/expressionUnits";
import { SentenceAskPanel } from "@/components/SentenceAskPanel";
import {
  findLearningSpan,
  listClickableSpans,
  peekLearningSpans,
} from "@/lib/learningSpans";
import { DEFAULT_LEARNING_LANGUAGE_CODE, learningLanguageTextDir, type LearningLanguageCode } from "@/lib/learningLanguages";
import { loadExpressionUnits } from "@/lib/requestExpressionUnits";
import { loadLearningSpans } from "@/lib/requestLearningSpans";
import {
  deleteAskThread,
  loadSentenceNote,
  saveSentenceUnits,
  sentenceNoteKey,
  threadForWords,
  type SentenceNote,
} from "@/lib/sentenceNotes";
import { isSentenceVocabUnit } from "@/lib/vocabulary";

/**
 * 문장분석 창 — 문장 하나가 무슨 뜻이고 왜 그런지 읽는 곳.
 * 문장(낱말을 누르면 그 낱말) → 뜻 → 듣기 → 표현 → 질문. 낱말·표현은 저마다 한 화면이고, 거기서 그 말에 대해 묻는다.
 */
export function EnglishAnalysisViewer({
  session,
  ui,
  locale,
  onSentence,
  onClose,
}: {
  session: EnglishAnalysisSession;
  ui: UICopy;
  locale: string;
  onSentence: () => void;
  onClose: () => void;
}) {
  const vocab = useVocabPreviewOptional();
  const learningLanguage = useLearningLanguageOptional();
  const language = learningLanguage?.targetLanguage ?? DEFAULT_LEARNING_LANGUAGE_CODE;
  const sentence = session.target.contextSentence;
  const onWord = session.tab === "word";
  const title = onWord ? ui.vocabSaveFromChat : ui.inspectTabSentence;

  const identity = { sentence, language, uiLanguage: locale };
  // The note follows the sentence on screen: when the sheet moves to another
  // sentence, that sentence's note is read in the same render.
  const noteKey = sentenceNoteKey(sentence, language, locale);
  const [noteState, setNoteState] = useState<{ key: string; note: SentenceNote | null }>(() => ({ key: noteKey, note: loadSentenceNote(identity) }));
  if (noteState.key !== noteKey) setNoteState({ key: noteKey, note: loadSentenceNote(identity) });
  const note = noteState.key === noteKey ? noteState.note : null;
  const setNote = (next: SentenceNote | null) => setNoteState({ key: noteKey, note: next });

  const closeAll = () => {
    vocab?.close();
    onClose();
  };
  const ask = (selected: string) => (
    <SentenceAskPanel
      key={selected}
      ui={ui}
      sentence={sentence}
      selected={selected}
      note={note}
      context={session.target.context}
      uiLanguage={locale}
      targetLanguage={language}
      onNote={setNote}
      onDelete={(threadId) => setNote(deleteAskThread(identity, threadId))}
    />
  );

  return (
    // data-scene-skip: "My에서 찾기"가 뒤 화면을 찍을 때 이 시트는 빼고(lib/notes/sceneShots.ts snapScene).
    <div data-scene-skip="1" className="fixed inset-0 z-[90] flex items-start justify-center bg-slate-900/40 p-3 pt-4 sm:items-center sm:pt-3">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label={ui.insightClose}
        onClick={closeAll}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-analysis={session.tab}
        className="relative z-10 flex max-h-[86vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-surface shadow-xl"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <div className="flex min-h-13 shrink-0 items-center px-2">
          {onWord ? <IconButton data-analysis-back name="back" label={ui.inspectTabSentence} onClick={onSentence} /> : null}
          <h2 className={`min-w-0 flex-1 text-title font-bold text-ink ${onWord ? "" : "ps-2"}`}>{title}</h2>
          <IconButton name="close" label={ui.insightClose} onClick={closeAll} />
        </div>
        <div key={onWord ? session.word : "sentence"} className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto px-4 pb-6 pt-2">
          {onWord ? (
            <WordTab session={session} ui={ui} ask={ask} />
          ) : (
            <SentenceTab session={session} ui={ui} locale={locale} language={language} note={note} ask={ask} />
          )}
        </div>
      </div>
    </div>
  );
}

const heading = "text-note font-semibold text-slate-400";

function SentenceTab({
  session,
  ui,
  locale,
  language,
  note,
  ask,
}: {
  session: EnglishAnalysisSession;
  ui: UICopy;
  locale: string;
  language: LearningLanguageCode;
  note: SentenceNote | null;
  ask: (selected: string) => ReactNode;
}) {
  const analysisApi = useEnglishAnalysisOptional();
  const { target } = session;
  const sentence = target.contextSentence;
  const meaning = target.analysisTranslation?.replace(/\s+/g, " ").trim() || session.translation;
  const expressions = useExpressions(sentence, language, locale);
  const words = listClickableSpans(sentence, language);
  const spans = language === "en" ? null : peekLearningSpans(sentence, language);

  const openPart = (text: string, expression: boolean) => {
    const part = text.replace(/\s+/g, " ").trim();
    if (!part || (!expression && isSameAnalysisSpan(part, sentence))) return;
    const inner = findLearningSpan(spans, part)?.inner;
    analysisApi?.open({
      ...target,
      selectedText: part,
      intent: "word",
      allowVocabSave: expression,
      innerUnits: inner?.length ? inner : undefined,
    });
  };

  const current = threadForWords(note, sentence);
  const asked = (note?.threads ?? []).filter((thread) => thread.id !== current?.id);

  return (
    <>
      <section className="flex flex-col gap-2">
        <p data-analysis-sentence lang={language} dir={learningLanguageTextDir(language)} className="text-focus font-bold leading-snug text-ink">
          {partsOf(sentence, expressions).map((part) => (
            <span key={part.start} className={part.expression ? EXPRESSION_MARK : undefined}>
              {words.filter((word) => word.start >= part.start && word.start < part.end).map((word, index, inside) => (
                <span key={word.start}>
                  {sentence.slice(inside[index - 1]?.end ?? part.start, word.start)}
                  <button type="button" data-analysis-word onClick={() => openPart(word.text, expressions.includes(word.text))} className="rounded-sm text-start hover:bg-white/10">
                    {word.text}
                  </button>
                </span>
              ))}
              {sentence.slice(words.findLast((word) => word.start >= part.start && word.start < part.end)?.end ?? part.start, part.end)}
            </span>
          ))}
        </p>
        {meaning ? (
          <p dir="auto" data-analysis-meaning className="text-chat leading-relaxed text-slate-300">{meaning}</p>
        ) : session.loading ? (
          <p className="text-chat text-slate-400">{ui.exploreLoading}</p>
        ) : session.failed ? (
          <p className="text-chat text-bad">{ui.exploreFailed}</p>
        ) : null}
        <TTSButton text={sentence} ariaLabel={ui.listen} className="-ms-2.5" />
      </section>

      {expressions.length ? (
        <section>
          <h3 className={heading}>{ui.partExpression}</h3>
          {expressions.map((text) => (
            <GoRow key={text} label={text} data-analysis-expression onClick={() => openPart(text, true)} />
          ))}
        </section>
      ) : null}

      {ask(sentence)}

      {asked.length ? (
        <section>
          <h3 className={heading}>{ui.askNotesTitle}</h3>
          {asked.map((thread) => (
            <GoRow key={thread.id} label={thread.selected} data-analysis-asked onClick={() => openPart(thread.selected, expressions.includes(thread.selected))} />
          ))}
        </section>
      ) : null}
    </>
  );
}

/** 문장을 표현인 곳과 아닌 곳으로 나눈다. 겹치는 표현은 한 덩어리. */
function partsOf(sentence: string, expressions: string[]): { start: number; end: number; expression: boolean }[] {
  const parts: { start: number; end: number; expression: boolean }[] = [];
  let at = 0;
  for (const { start, end } of locateUnits(sentence, expressions)) {
    const last = parts.at(-1);
    if (last && start < at) {
      last.end = at = Math.max(at, end);
      continue;
    }
    if (start > at) parts.push({ start: at, end: start, expression: false });
    parts.push({ start, end, expression: true });
    at = end;
  }
  if (at < sentence.length) parts.push({ start: at, end: sentence.length, expression: false });
  return parts;
}

/** 이 문장에 든 표현. 영어는 표현 찾기(문장 노트에 남은 것 먼저), 그 밖은 낱말 나누기에서 표현·문법으로 나온 것. */
function useExpressions(sentence: string, language: LearningLanguageCode, locale: string): string[] {
  const key = `${language}:${sentence}`;
  const [found, setFound] = useState<{ key: string; list: string[] } | null>(null);
  useEffect(() => {
    let cancelled = false;
    const identity = { sentence, language, uiLanguage: locale };
    const load = async (): Promise<string[]> => {
      if (language !== "en") {
        await loadLearningSpans(sentence, language);
        return (peekLearningSpans(sentence, language) ?? []).filter((span) => span.kind !== "word").map((span) => span.text);
      }
      // Units found for this sentence before are read from its note; only a
      // sentence seen for the first time asks the server.
      const kept = loadSentenceNote(identity)?.units;
      if (kept?.length) return kept;
      const units = await loadExpressionUnits(sentence, language);
      if (units.length) saveSentenceUnits(identity, units);
      return units;
    };
    void load().then((list) => {
      if (cancelled) return;
      const seen = new Map(list.filter((text) => text && !isSameAnalysisSpan(text, sentence)).map((text) => [text.toLowerCase(), text]));
      setFound({ key, list: [...seen.values()] });
    });
    return () => {
      cancelled = true;
    };
  }, [key, sentence, language, locale]);
  return found?.key === key ? found.list : [];
}

function WordTab({ session, ui, ask }: { session: EnglishAnalysisSession; ui: UICopy; ask: (selected: string) => ReactNode }) {
  const analysisApi = useEnglishAnalysisOptional();
  const vocab = useVocabPreviewOptional();
  const { word, target } = session;
  const sentence = target.contextSentence;
  const wholeSentence = isSameAnalysisSpan(word, sentence);
  const blockedSentence = wholeSentence && target.allowVocabSave !== true;
  const allowSave =
    target.allowVocabSave === true ||
    (!wholeSentence && target.intent === "word" && !isSentenceVocabUnit(word, sentence));

  useEffect(() => {
    if (!word || blockedSentence) return;
    vocab?.open(word, wholeSentence ? undefined : sentence);
    // Intentionally omit vocab.open from deps to avoid refetch loops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word, sentence, blockedSentence]);

  if (!word || blockedSentence) return null;
  return (
    <>
      <VocabWordPanel
        word={vocab?.word || word}
        detail={vocab?.detail ?? null}
        isLoading={vocab?.isLoading ?? true}
        isSaving={vocab?.isSaving ?? false}
        loadFailed={vocab?.loadFailed ?? false}
        alreadySaved={vocab?.alreadySaved ?? false}
        allowSave={allowSave}
        innerUnits={target.innerUnits}
        ui={ui}
        onSave={() => vocab?.save()}
        onInnerClick={(text) => {
          if (!text || isSameAnalysisSpan(text, word)) return;
          analysisApi?.open({ ...target, selectedText: text, intent: "word", allowVocabSave: undefined, innerUnits: undefined });
        }}
      />
      {ask(word)}
    </>
  );
}
