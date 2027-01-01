"use client";

import { useState } from "react";
import { INLINE_BUTTON } from "@/components/Controls";
import { LineMeaning } from "@/components/conversation/LineMeaning";
import { DictNotes } from "@/components/studyMap/DictNotes";
import { LearningText } from "@/components/LearningText";
import { useLearningLanguageOptional } from "@/contexts/LearningLanguageContext";
import { SegmentPlayButton } from "@/components/videoLearning/SegmentPlayButton";
import type { UICopy } from "@/lib/copy";
import type { VideoSubtitle } from "@/lib/videoLearning";
import { formatSubtitleTime } from "@/lib/videoLearning";

export function CurrentSubtitleCard({
  ui,
  locale,
  cue,
  videoId,
  context,
  playing,
  sessionSaved,
  onPlaySegment,
  onSaveSession,
}: {
  ui: UICopy;
  locale: string;
  cue: VideoSubtitle | null;
  videoId?: string | null;
  /** The video's summary and neighbouring lines, so a pronoun is translated right. */
  context?: string[];
  playing: boolean;
  sessionSaved: boolean;
  onPlaySegment: () => void;
  onSaveSession: () => void;
}) {
  const ledgerLanguage = useLearningLanguageOptional()?.targetLanguage ?? "en";
  /** 뜻을 펼친 줄. */
  const [read, setRead] = useState<string | null>(null);
  if (!cue) {
    return (
      <div className="px-4 py-5">
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onSaveSession}
            disabled={sessionSaved}
            className="rounded-xl bg-act px-3 py-1.5 text-xs font-medium text-white hover:bg-act-hover disabled:bg-white/15 disabled:text-white/50"
          >
            {sessionSaved ? ui.videoLearnSessionSaved : ui.videoLearnSaveSession}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-4">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onPlaySegment()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onPlaySegment();
          }
        }}
        className={`cursor-pointer rounded-xl px-3 py-3 text-left transition ${
          playing ? "bg-[#e8e8e4]" : "bg-white/5 hover:bg-white/10"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <LearningText
              text={cue.original}
              className={`text-[1.05rem] font-semibold leading-snug ${
                playing ? "text-neutral-900" : "text-slate-100"
              }`}
            />
            <DictNotes text={cue.original} language={ledgerLanguage} tone={playing ? "light" : "dark"} className="mt-1.5" />
            {read === cue.id ? <LineMeaning ui={ui} text={cue.original} language={ledgerLanguage} locale={locale} known={cue.translation.trim()} videoId={videoId ?? undefined} context={context} light={playing} /> : null}
          </div>
          <SegmentPlayButton
            ariaLabel={ui.listen}
            playing={playing}
            onPlay={onPlaySegment}
            tone={playing ? "onDark" : "light"}
          />
        </div>
        <p
          className={`mt-2 text-xs tabular-nums ${
            playing ? "text-white/60" : "text-slate-400"
          }`}
        >
          {formatSubtitleTime(cue.startTime)}
          {" – "}
          {formatSubtitleTime(cue.endTime)}
        </p>
      </div>
      <div className="mt-3 flex items-center justify-center gap-4">
        {ledgerLanguage === locale ? null : (
          <button type="button" data-cue-meaning aria-pressed={read === cue.id} onClick={() => setRead((now) => (now === cue.id ? null : cue.id))} className={INLINE_BUTTON}>
            {ui.translation}
          </button>
        )}
        <button
          type="button"
          onClick={onSaveSession}
          disabled={sessionSaved}
          className="rounded-xl bg-act px-3 py-1.5 text-xs font-medium text-white hover:bg-act-hover disabled:bg-white/15 disabled:text-white/50"
        >
          {sessionSaved ? ui.videoLearnSessionSaved : ui.videoLearnSaveSession}
        </button>
      </div>
    </div>
  );
}
