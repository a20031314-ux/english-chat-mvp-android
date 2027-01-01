"use client";

import { useState } from "react";
import { INLINE_BUTTON, IconButton } from "@/components/Controls";
import type { UICopy } from "@/lib/copy";
import { isSameAnalysisSpan } from "@/lib/englishAnalysis";
import { requestExpressionAsk } from "@/lib/requestExpressionAsk";
import {
  saveAskTurn,
  threadForWords,
  type SentenceNote,
} from "@/lib/sentenceNotes";

/**
 * Ask your own question about the sentence, or about the word on screen.
 *
 * The answer is kept as a note on those words (lib/sentenceNotes): the next
 * question about the same words is a follow-up in the same thread, and the
 * thread is there the next time the sentence is opened.
 */
export function SentenceAskPanel({
  ui,
  sentence,
  selected,
  note,
  context,
  uiLanguage,
  targetLanguage,
  onNote,
  onDelete,
}: {
  ui: UICopy;
  sentence: string;
  /** The words being asked about; the whole sentence on the sentence screen. */
  selected: string;
  note: SentenceNote | null;
  context?: string[];
  uiLanguage: string;
  targetLanguage: string;
  onNote: (note: SentenceNote | null) => void;
  onDelete: (threadId: string) => void;
}) {
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const thread = threadForWords(note, selected);

  type Preset = "meaning" | "form" | "alternatives";
  const presets: Array<{ id: Preset; label: string }> = [
    // 문장 전체의 뜻은 이미 위에 있다.
    ...(isSameAnalysisSpan(selected, sentence) ? [] : [{ id: "meaning" as const, label: ui.quickAskMeaning }]),
    { id: "form", label: ui.quickAskForm },
    { id: "alternatives", label: ui.quickAskAlternatives },
  ];

  // A typed question, or a one-tap one (its label is what the thread shows;
  // the server words the question itself and counts it on its own allowance).
  const send = async (preset?: { id: Preset; label: string }) => {
    const asked = preset ? preset.label : question.replace(/\s+/g, " ").trim();
    if (!asked || pending) return;
    setPending(asked);
    setError("");
    const result = await requestExpressionAsk({
      sentence,
      selected,
      question: asked,
      ...(preset ? { preset: preset.id } : {}),
      history: thread?.turns,
      context,
      interfaceLanguage: uiLanguage,
      targetLanguage,
    });
    setPending("");
    if (!result.ok) {
      setError(
        result.reason === "limit"
          ? ui.askLimitReached.replace("{limit}", String(result.limit || ""))
          : ui.askFailed,
      );
      return;
    }
    if (!preset) setQuestion("");
    onNote(
      saveAskTurn(
        { sentence, language: targetLanguage, uiLanguage },
        selected,
        { question: asked, answer: result.answer },
      ),
    );
  };

  return (
    <section data-analysis-ask className="flex flex-col gap-2">
      {thread || pending ? (
        <ol aria-live="polite" className="flex flex-col gap-4">
          {[...(thread?.turns ?? []), ...(pending ? [{ question: pending, answer: ui.askLoading, at: 0 }] : [])].map((turn, index) => (
            <li key={`${turn.at}-${index}`} className="flex flex-col gap-1">
              <p dir="auto" className="text-note font-semibold text-slate-400">{turn.question}</p>
              <p dir="auto" className={`whitespace-pre-line text-chat leading-relaxed ${turn.at ? "text-ink" : "text-slate-400"}`}>{turn.answer}</p>
            </li>
          ))}
        </ol>
      ) : null}
      {thread && !pending ? (
        <IconButton data-analysis-ask-delete name="trash" label={ui.askDeleteThread} onClick={() => onDelete(thread.id)} className="-me-2.5 self-end" />
      ) : null}

      <div className="flex flex-wrap gap-x-6">
        {presets.map((preset) => (
          <button key={preset.id} type="button" data-analysis-preset={preset.id} disabled={Boolean(pending)} onClick={() => void send(preset)} className={INLINE_BUTTON}>
            {preset.label}
          </button>
        ))}
      </div>

      <form
        className="flex items-end rounded-xl bg-white/10"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <textarea
          dir="auto"
          value={question}
          onChange={(event) => setQuestion(event.target.value.slice(0, 300))}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void send();
            }
          }}
          rows={1}
          placeholder={ui.askSend}
          aria-label={ui.askSend}
          disabled={Boolean(pending)}
          className="field-sizing-content min-h-12 min-w-0 flex-1 resize-none bg-transparent px-3 py-3 text-chat text-ink placeholder:text-slate-400 focus:outline-none disabled:opacity-60"
        />
        <IconButton data-analysis-send name="send" label={ui.askSend} disabled={!question.trim() || Boolean(pending)} onClick={() => void send()} className="my-0.5" />
      </form>
      {error ? <p className="text-note text-bad">{error}</p> : null}
    </section>
  );
}
