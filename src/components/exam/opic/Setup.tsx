"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChoiceRow, IconButton, INLINE_BUTTON } from "@/components/Controls";
import { Choice, CloseButton, ExamFrame, NextButton, PlainButton } from "@/components/exam/opic/ExamParts";
import { EXAM_SPEECH, EXAM_VOICE } from "@/components/exam/opic/QuestionScreen";
import { BodyLayer } from "@/components/FullScreenLayer";
import type { UICopy } from "@/lib/copy";
import { levelName } from "@/lib/exam/opic/levels";
import { LEVELS, LEVEL_SAMPLES, type Level } from "@/lib/exam/opic/question";
import { playRecording, recordAnswer, type AnswerRecorder, type Recording } from "@/lib/exam/opic/recorder";
import { playTts, stopTts } from "@/lib/ttsPlayer";

/** 본문항 앞 두 화면 — 내 말하기 수준 고르기(예시 듣기) · 기기 점검(소리, 마이크 녹음 다시 듣기). */

const levelNames = (ui: UICopy): Record<Level, string> => ({ 1: ui.opicLevel1, 2: ui.opicLevel2, 3: ui.opicLevel3, 4: ui.opicLevel4, 5: ui.opicLevel5, 6: ui.opicLevel6 });

/** 연습 화면 머리의 난이도("5-5") — 누르면 창에서 바꾼다. levels는 고른 유형이 나오는 난이도만. */
export function LevelButton({ ui, level, levels, light = false, onPick }: { ui: UICopy; level: Level; levels: readonly Level[]; /** 시험 화면의 밝은 바탕. */ light?: boolean; onPick: (level: Level) => void }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const names = levelNames(ui);
  return (
    <>
      <button type="button" data-opic-level={level} aria-haspopup="dialog" aria-label={`${levelName(level)}. ${names[level]}`} onClick={() => setOpen(true)} className={`${INLINE_BUTTON} px-2 underline decoration-dotted underline-offset-4 ${light ? "text-exam-navy! hover:text-exam-ink!" : ""}`}>
        <span dir="ltr">{levelName(level)}</span>
      </button>
      {open ? (
        <BodyLayer>
          <div className="fixed inset-0 z-[140] flex items-end justify-center bg-black/60 sm:items-center" onClick={() => setOpen(false)}>
            <div role="dialog" aria-modal="true" aria-labelledby={id} data-opic-levels onClick={(event) => event.stopPropagation()} onKeyDown={(event) => (event.key === "Escape" ? setOpen(false) : undefined)} className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-surface p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:rounded-2xl">
              <div className="flex items-start gap-2 pb-2">
                <p id={id} className="min-w-0 flex-1 py-2 text-title font-semibold text-ink">{ui.opicLevelTitle}</p>
                <IconButton name="close" label={ui.guideClose} onClick={() => setOpen(false)} />
              </div>
              <div role="radiogroup" aria-labelledby={id}>
                {levels.map((one) => (
                  <ChoiceRow
                    key={one}
                    data-level={one}
                    label={
                      <span className="flex gap-4 py-3">
                        <span dir="ltr" className="shrink-0">{levelName(one)}</span>
                        <span className="font-normal text-slate-300">{names[one]}</span>
                      </span>
                    }
                    on={one === level}
                    onClick={() => {
                      setOpen(false);
                      if (one !== level) onPick(one);
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </BodyLayer>
      ) : null}
    </>
  );
}

export function LevelScreen({ ui, start, least = 1, onPick, onClose }: { ui: UICopy; start: Level | null; /** 정해진 회차는 15문항이라 3부터. */ least?: Level; onPick: (level: Level) => void; onClose: () => void }) {
  const [level, setLevel] = useState<Level | null>(start && start >= least ? start : null);
  useEffect(() => () => stopTts(), []);
  const names = levelNames(ui);
  return (
    <ExamFrame title="Self Assessment" right={<CloseButton label={ui.guideClose} onClick={onClose} />} footer={<NextButton disabled={!level} onClick={() => level && onPick(level)} />}>
      <h2 id="opic-level" className="text-heading font-bold">{ui.opicLevelTitle}</h2>
      <div role="radiogroup" aria-labelledby="opic-level" className="flex flex-col gap-2.5">
        {LEVELS.filter((one) => one >= least).map((one) => (
          <div key={one} className="flex gap-2">
            <Choice id={one} on={level === one} onPick={() => setLevel(one)}>
              {one}. {names[one]}
            </Choice>
            <PlainButton className="w-12 shrink-0 px-0" onClick={() => void playTts(LEVEL_SAMPLES[one], EXAM_SPEECH, EXAM_VOICE).catch(() => undefined)}>
              <span aria-hidden>🔊</span>
              <span className="sr-only">{ui.opicLevelListen.replace("{n}", String(one))}</span>
            </PlainButton>
          </div>
        ))}
      </div>
    </ExamFrame>
  );
}

type Mic = "idle" | "opening" | "recording" | "recorded" | "off";

export function DeviceScreen({ ui, onReady, onClose }: { ui: UICopy; onReady: () => void; onClose: () => void }) {
  const [sound, setSound] = useState<"idle" | "playing" | "heard" | "off">("idle");
  const [mic, setMic] = useState<Mic>("idle");
  const [level, setLevel] = useState(0);
  const [sample, setSample] = useState<Recording | null>(null);
  const [playing, setPlaying] = useState(false);
  const recorder = useRef<AnswerRecorder | null>(null);
  const stopPlaying = useRef<(() => void) | null>(null);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      stopTts();
      recorder.current?.cancel();
      stopPlaying.current?.();
    };
  }, []);
  useEffect(() => {
    if (mic !== "recording") return;
    const timer = window.setInterval(() => setLevel(recorder.current?.level() ?? 0), 120);
    return () => window.clearInterval(timer);
  }, [mic]);

  const playSound = async () => {
    setSound("playing");
    let started = false;
    await playTts("This is a sound check. Can you hear me clearly?", EXAM_SPEECH, EXAM_VOICE, () => {
      started = true;
    }).catch(() => undefined);
    if (!gone.current) setSound(started ? "heard" : "off");
  };
  const toggleMic = async () => {
    if (mic === "recording") {
      const opened = recorder.current;
      recorder.current = null;
      const made = opened ? await opened.stop().catch(() => null) : null;
      if (gone.current) return;
      setSample(made);
      setMic(made && made.bytes.byteLength > 1200 ? "recorded" : "off");
      return;
    }
    stopTts();
    stopPlaying.current?.();
    setMic("opening");
    try {
      const opened = await recordAnswer();
      if (gone.current) return opened.cancel();
      recorder.current = opened;
      setMic("recording");
    } catch {
      if (!gone.current) setMic("off");
    }
  };
  const playMine = () => {
    if (playing) return stopPlaying.current?.();
    if (!sample) return;
    setPlaying(true);
    stopPlaying.current = playRecording(sample, () => setPlaying(false));
  };

  const box = "flex flex-col gap-3 rounded-xl border border-exam-line bg-exam-paper p-4";
  return (
    <ExamFrame title="Pre-Test Setup" right={<CloseButton label={ui.guideClose} onClick={onClose} />} footer={<NextButton disabled={!(sound === "heard" && mic === "recorded")} onClick={onReady} />}>
      <h2 className="text-heading font-bold">{ui.opicDevice}</h2>
      <section className={box}>
        <h3 className="text-chat font-bold">1. {ui.opicSound}</h3>
        <PlainButton disabled={sound === "playing" || mic === "recording"} onClick={() => void playSound()}>
          {ui.opicSoundPlay}
          {sound === "heard" ? <span aria-hidden className="text-exam-level">✓</span> : null}
        </PlainButton>
        {sound === "off" ? <p role="status" className="text-body">{ui.opicSoundOff}</p> : null}
      </section>
      <section className={box}>
        <h3 className="text-chat font-bold">2. {ui.opicMic}</h3>
        <div className="flex gap-2">
          <PlainButton className="flex-1" disabled={mic === "opening"} onClick={() => void toggleMic()}>
            {mic === "recording" ? <span aria-hidden className="size-3 rounded-full bg-bad" /> : null}
            {mic === "recording" ? ui.opicRecording : mic === "recorded" ? ui.opicRecordAgain : ui.opicRecord}
          </PlainButton>
          <PlainButton className="flex-1" disabled={mic !== "recorded"} onClick={playMine}>
            {playing ? <span aria-hidden>■</span> : null}
            {ui.opicPlayMine}
          </PlainButton>
        </div>
        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-exam-line">
          <div className="h-2 bg-exam-level" style={{ width: `${mic === "recording" ? Math.round(level * 100) : 0}%` }} />
        </div>
        {mic === "off" ? <p role="status" className="text-body">{ui.opicMicOff}</p> : null}
      </section>
    </ExamFrame>
  );
}
