"use client";

import { ICON_BUTTON, LineIcon } from "@/components/Controls";
import { useEffect, useRef, useState } from "react";
import { useLearningLanguageOptional } from "@/contexts/LearningLanguageContext";
import {
  DEFAULT_LEARNING_LANGUAGE_CODE,
  learningLanguageSpeechTag,
} from "@/lib/learningLanguages";
import { playTts, prefetchTts } from "@/lib/ttsPlayer";

type TTSButtonProps = {
  text: string;
  className?: string;
  ariaLabel?: string;
  /** Override BCP-47 speech language (defaults to current learning language). */
  lang?: string;
  /** A scene voice (roleplay/voices.ts): lines the app wrote, cached once for everyone. Leave out for anything a learner wrote. */
  voice?: string;
  /** Plays something other than live TTS (e.g. a checked letter-sound file); no prefetch then. */
  play?: () => Promise<unknown>;
  /** 끝까지 들었을 때(도중에 멈추면 안 부름). */
  onHeard?: () => void;
};

export function TTSButton({ text, className, ariaLabel, lang, voice, play, onHeard }: TTSButtonProps) {
  const [busy, setBusy] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const learningLanguage = useLearningLanguageOptional();
  const speechLang =
    lang ||
    learningLanguageSpeechTag(
      learningLanguage?.targetLanguage ?? DEFAULT_LEARNING_LANGUAGE_CODE,
    );

  useEffect(() => {
    const trimmed = text.trim();
    if (!trimmed || play) return;

    const node = buttonRef.current;
    let visible = !node;
    let debounce: number | undefined;

    const queue = () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => {
        if (visible) prefetchTts(trimmed, speechLang, voice);
      }, 400);
    };

    if (!node || typeof IntersectionObserver === "undefined") {
      queue();
      return () => window.clearTimeout(debounce);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible) queue();
      },
      { rootMargin: "160px" },
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
      window.clearTimeout(debounce);
    };
  }, [text, speechLang, voice, play]);

  const handleSpeak = async () => {
    const trimmed = text.trim();
    if (!trimmed || busy) {
      return;
    }

    setBusy(true);
    try {
      if (play) await play();
      else if (await playTts(trimmed, speechLang, voice)) onHeard?.();
    } catch (error) {
      console.error("TTS failed:", error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      onPointerDown={() => {
        const trimmed = text.trim();
        if (trimmed && !play) prefetchTts(trimmed, speechLang, voice);
      }}
      onClick={() => {
        void handleSpeak();
      }}
      disabled={busy || !text.trim()}
      lang={speechLang}
      aria-label={ariaLabel ?? "Listen"}
      aria-busy={busy}
      className={`-my-1.5 ${ICON_BUTTON} ${className ?? ""}`}
    >
      <LineIcon name="sound" />
    </button>
  );
}
