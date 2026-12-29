"use client";

import { useEffect, useRef, useState } from "react";
import { CloseButton, ExamFrame, NextButton, PlainButton } from "@/components/exam/opic/ExamParts";
import { EXAM_SPEECH, EXAM_VOICE } from "@/components/exam/opic/QuestionScreen";
import type { UICopy } from "@/lib/copy";
import { LEVELS, LEVEL_SAMPLES, type Level } from "@/lib/exam/opic/diagnosis";
import { playRecording, recordAnswer, type AnswerRecorder, type Recording } from "@/lib/exam/opic/recorder";
import { playTts, stopTts } from "@/lib/ttsPlayer";

/** 본문항 앞 두 화면 — 내 말하기 수준 고르기(예시 듣기) · 기기 점검(소리, 마이크 녹음 다시 듣기). */

export function LevelScreen({ ui, start, onPick, onClose }: { ui: UICopy; start: Level | null; onPick: (level: Level) => void; onClose: () => void }) {
  const [level, setLevel] = useState<Level | null>(start);
  useEffect(() => () => stopTts(), []);
  const names: Record<Level, string> = { 1: ui.opicLevel1, 2: ui.opicLevel2, 3: ui.opicLevel3, 4: ui.opicLevel4, 5: ui.opicLevel5, 6: ui.opicLevel6 };
  return (
    <ExamFrame title="Self Assessment" right={<CloseButton label={ui.guideClose} onClick={onClose} />} footer={<NextButton disabled={!level} onClick={() => level && onPick(level)} />}>
      <h2 id="opic-level" className="text-heading font-bold">{ui.opicLevelTitle}</h2>
      <div role="radiogroup" aria-labelledby="opic-level" className="flex flex-col gap-2.5">
        {LEVELS.map((one) => (
          <div key={one} className="flex gap-2">
            <button
              type="button"
              role="radio"
              data-exam-pick={one}
              aria-checked={level === one}
              onClick={() => setLevel(one)}
              className={`flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg border px-3.5 py-2.5 text-start text-body ${level === one ? "border-exam-navy bg-exam-pick" : "border-exam-edge bg-exam-paper"}`}
            >
              <span aria-hidden className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${level === one ? "border-exam-navy" : "border-exam-edge"}`}>
                {level === one ? <span className="size-2.5 rounded-full bg-exam-navy" /> : null}
              </span>
              <span>
                {one}. {names[one]}
              </span>
            </button>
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
