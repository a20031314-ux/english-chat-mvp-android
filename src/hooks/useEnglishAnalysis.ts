"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLearningLanguageOptional } from "@/contexts/LearningLanguageContext";
import type { Locale } from "@/lib/copy";
import type { EnglishAnalysisTarget } from "@/lib/englishAnalysis";
import { isSameAnalysisSpan } from "@/lib/englishAnalysis";
import { DEFAULT_LEARNING_LANGUAGE_CODE } from "@/lib/learningLanguages";
import {
  loadSentenceNote,
  saveSentenceTranslation,
} from "@/lib/sentenceNotes";
import { translateUtterance } from "@/lib/translateUtterance";
import { noteComprehension } from "@/lib/learner/comprehensionClient";

export type InspectTab = "sentence" | "word";

export type EnglishAnalysisSession = {
  target: EnglishAnalysisTarget;
  tab: InspectTab;
  /** The word or phrase the word screen is on. */
  word: string;
  translation: string;
  loading: boolean;
  failed: boolean;
};

const clean = (text: string | undefined) => text?.replace(/\s+/g, " ").trim() ?? "";

export function useEnglishAnalysis(locale: Locale) {
  const learningLanguage = useLearningLanguageOptional();
  const targetLanguage =
    learningLanguage?.targetLanguage ?? DEFAULT_LEARNING_LANGUAGE_CODE;
  const [session, setSession] = useState<EnglishAnalysisSession | null>(null);
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  const sentenceReqRef = useRef(0);

  const close = useCallback(() => {
    sentenceReqRef.current += 1;
    setSession(null);
  }, []);

  const loadSentence = useCallback(
    async (target: EnglishAnalysisTarget) => {
      const req = sentenceReqRef.current + 1;
      sentenceReqRef.current = req;
      const settle = (next: Partial<EnglishAnalysisSession>) => {
        if (sentenceReqRef.current !== req) return;
        setSession((prev) => (prev ? { ...prev, loading: false, ...next } : prev));
      };
      const identity = {
        sentence: target.contextSentence,
        language: targetLanguage,
        uiLanguage: locale,
      };
      // The same sentence opened again reads the translation it got the first
      // time, rather than asking again and getting it worded another way.
      const kept = loadSentenceNote(identity)?.translation;
      if (kept) return settle({ translation: kept });
      try {
        const translation = await translateUtterance({
          text: target.contextSentence,
          locale,
          interfaceLanguage: locale,
          targetLanguage,
          sourceType: target.sourceType,
          context: target.context,
          ...(target.videoId ? { videoId: target.videoId } : {}),
        });
        if (translation) saveSentenceTranslation(identity, translation);
        settle({ translation: translation || "" });
      } catch {
        settle({ failed: true });
      }
    },
    [locale, targetLanguage],
  );

  const open = useCallback(
    (next: EnglishAnalysisTarget) => {
      const selectedText = clean(next.selectedText);
      const contextSentence = clean(next.contextSentence);
      if (!selectedText || !contextSentence) return;

      const target = { ...next, selectedText, contextSentence };
      const part = !isSameAnalysisSpan(selectedText, contextSentence);
      // A part of the sentence has its own screen, whether it was tapped or selected.
      const tab: InspectTab = target.intent === "word" || part ? "word" : "sentence";
      // A word or phrase opened for its meaning is one they did not know.
      if (target.intent === "word" && part) {
        noteComprehension(targetLanguage, { kind: "lookup", text: selectedText });
      }
      const prev = sessionRef.current;
      if (prev && isSameAnalysisSpan(prev.target.contextSentence, contextSentence)) {
        setSession({
          ...prev,
          target: { ...prev.target, ...target, innerUnits: target.innerUnits },
          tab,
          word: selectedText,
        });
        return;
      }

      sentenceReqRef.current += 1;
      const provided = clean(target.translation);
      const needsTranslate = !provided && locale !== targetLanguage;
      setSession({
        target,
        tab,
        word: selectedText,
        translation: provided,
        loading: needsTranslate,
        failed: false,
      });
      if (needsTranslate) void loadSentence(target);
    },
    [loadSentence, locale, targetLanguage],
  );

  const showSentence = useCallback(() => {
    setSession((prev) => (prev ? { ...prev, tab: "sentence" } : prev));
  }, []);

  return {
    session,
    open,
    showSentence,
    close,
  };
}
