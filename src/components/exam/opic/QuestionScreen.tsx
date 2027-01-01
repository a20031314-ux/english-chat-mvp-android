"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { LineIcon } from "@/components/Controls";
import { CloseButton, ExamFrame, NextButton, PlainButton } from "@/components/exam/opic/ExamParts";
import type { UICopy } from "@/lib/copy";
import { MAX_ANSWER_S, recordAnswer, type AnswerRecorder, type Recording } from "@/lib/exam/opic/recorder";
import { playTts, prefetchTts, stopTts } from "@/lib/ttsPlayer";
import { tutorVoice } from "@/lib/chatPartner";

/**
 * 문항 하나 — 실제 시험과 같은 순서: 재생을 누르면 질문이 나오고, 끝나면 저절로 녹음, 5초 안에 한 번만 다시 듣기,
 * [Next]는 질문이 끝나고 5초 뒤. 질문 글과 시간은 보이지 않는다. 힌트·교정도 없다.
 */

const REPLAY_S = 5;
const NEXT_S = 5;
const MAY_MOVE_S = 120;
/** 소리가 이만큼 안 나오면 못 튼 것으로 본다. */
const START_WAIT_MS = 20_000;

export const EXAM_VOICE = tutorVoice("en", "f");
export const EXAM_SPEECH = "en-US";

type Phase = "ready" | "playing" | "recording" | "nomic";

export function QuestionScreen({ ui, text, n, total, title, onNext, onClose, note, endAt, level }: { /** 제목 옆의 난이도 — 연습만. */ level?: ReactNode; ui: UICopy; text: string; n?: number; total?: number; title: string; onNext: (recording: Recording | null, timeUp?: boolean) => void; onClose: () => void; note?: ReactNode; /** 시험이 끝나는 시각 — 되면 하던 답을 여기까지로 넘긴다. */ endAt?: number }) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [failed, setFailed] = useState(false);
  const [plays, setPlays] = useState(0);
  const [clock, setClock] = useState({ played: 0, answered: 0, level: 0 });
  const recorder = useRef<AnswerRecorder | null>(null);
  const turn = useRef(0);
  const leaving = useRef(false);

  useEffect(() => prefetchTts(text, EXAM_SPEECH, EXAM_VOICE), [text]);
  // 나가면 소리와 마이크를 닫는다.
  useEffect(
    () => () => {
      turn.current += 1;
      stopTts();
      recorder.current?.cancel();
    },
    [],
  );

  const startRecording = async (mine: number) => {
    try {
      const opened = await recordAnswer();
      if (turn.current !== mine) return opened.cancel();
      recorder.current = opened;
      setClock({ played: 0, answered: 0, level: 0 });
      setPhase("recording");
    } catch {
      if (turn.current === mine) setPhase("nomic");
    }
  };

  const play = async () => {
    const mine = (turn.current += 1);
    recorder.current?.cancel();
    recorder.current = null;
    setFailed(false);
    setClock({ played: 0, answered: 0, level: 0 });
    setPhase("playing");
    let started = false;
    const giveUp = window.setTimeout(() => {
      if (!started && turn.current === mine) stopTts();
    }, START_WAIT_MS);
    await playTts(text, EXAM_SPEECH, EXAM_VOICE, () => {
      started = true;
      if (turn.current === mine) setPlays((count) => count + 1);
    }).catch(() => undefined);
    window.clearTimeout(giveUp);
    if (turn.current !== mine) return;
    if (!started) {
      setFailed(true);
      setPhase("ready");
      return;
    }
    await startRecording(mine);
  };

  useEffect(() => {
    if (phase !== "playing" && phase !== "recording") return;
    const from = performance.now();
    const timer = window.setInterval(() => {
      const passed = (performance.now() - from) / 1000;
      setClock(phase === "playing" ? { played: passed, answered: 0, level: 0 } : { played: 0, answered: passed, level: recorder.current?.level() ?? 0 });
    }, 120);
    return () => window.clearInterval(timer);
  }, [phase, plays]);

  const recording = phase === "recording";
  const replayLeft = Math.ceil(REPLAY_S - clock.answered);
  const canReplay = recording && plays === 1 && replayLeft > 0;
  const canPlay = phase === "ready" || canReplay;
  const canNext = phase === "nomic" || (recording && clock.answered >= NEXT_S);
  const over = recording && clock.answered >= MAX_ANSWER_S;
  // 길이를 미리 알 수 없어 글자 수로 어림한다 — 끝나기 전에 꽉 차지 않게.
  const playedPart = recording ? 1 : phase === "playing" ? Math.min(0.95, clock.played / Math.max(3, text.length / 15)) : 0;

  const next = async (timeUp = false) => {
    if (leaving.current) return;
    leaving.current = true;
    const opened = recorder.current;
    recorder.current = null;
    turn.current += 1;
    onNext(opened ? await opened.stop().catch(() => null) : null, timeUp);
  };
  const timeUp = useEffectEvent(() => void next(true));
  useEffect(() => {
    if (endAt === undefined) return;
    // 화면이 꺼져 타이머가 밀렸어도 시각으로 끝낸다.
    const timer = window.setInterval(() => {
      if (Date.now() >= endAt) timeUp();
    }, 500);
    return () => window.clearInterval(timer);
  }, [endAt]);

  return (
    <ExamFrame
      title={title}
      right={<div className="flex items-center gap-1">{level}<CloseButton label={ui.opicQuit} onClick={onClose} /></div>}
      progress={n && total ? n / total : undefined}
      footer={<NextButton disabled={!canNext} onClick={() => void next()} />}
    >
      {n && total ? (
        <ol className="flex gap-1" aria-hidden>
          {Array.from({ length: total }, (_, index) => index + 1).map((number) => (
            <li
              key={number}
              className={`flex h-7 min-w-0 flex-1 items-center justify-center rounded-lg border text-caption font-semibold tabular-nums ${number === n ? "border-exam-navy bg-exam-navy text-exam-paper" : number < n ? "border-exam-edge bg-exam-line" : "border-exam-edge bg-exam-paper"}`}
            >
              {number}
            </li>
          ))}
        </ol>
      ) : null}
      <div className="flex h-40 gap-2.5">
        {/* 질문이 나오는 동안은 스피커, 그 밖은 마이크 — 녹음 중에만 빨강. */}
        <div aria-hidden data-exam-icon={phase === "playing" ? "sound" : "mic"} className="flex min-w-0 flex-1 items-center justify-center">
          <span className={`grid size-28 place-items-center rounded-full ${recording && !over ? "bg-bad text-exam-ink" : phase === "playing" ? "animate-pulse bg-exam-navy text-exam-paper motion-reduce:animate-none" : "text-exam-ink"}`}>
            <LineIcon name={phase === "playing" ? "sound" : "mic"} className="size-14" />
          </span>
        </div>
        <div aria-hidden className="flex w-3.5 shrink-0 flex-col justify-end overflow-hidden rounded-lg border border-exam-edge bg-exam-paper">
          <div data-exam-level className="bg-exam-level" style={{ height: `${Math.round(clock.level * 100)}%` }} />
        </div>
      </div>
      <div className="flex min-h-14 items-center gap-3.5">
        <button
          type="button"
          data-exam-play
          aria-label={ui.listen}
          disabled={!canPlay}
          onClick={() => void play()}
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-exam-navy text-exam-paper disabled:bg-exam-edge"
        >
          <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 4.5v15l12-7.5z" />
          </svg>
        </button>
        <div className="flex flex-1 flex-col gap-2">
          <div aria-hidden className="h-2 overflow-hidden rounded-full bg-exam-line">
            <div className="h-2 bg-exam-navy" style={{ width: `${Math.round(playedPart * 100)}%` }} />
          </div>
          {canReplay ? <p className="text-body font-semibold tabular-nums">{ui.opicReplay.replace("{n}", String(replayLeft))}</p> : null}
        </div>
      </div>
      <p role="status" data-exam-phase={phase} className="flex min-h-12 items-center justify-center gap-2.5 rounded-lg bg-exam-navy px-4 text-center text-chat font-semibold text-exam-paper">
        {recording && !over ? <span aria-hidden className="size-3 rounded-full bg-bad" /> : null}
        {over ? ui.opicRecEnd : recording ? ui.opicRecording : phase === "playing" ? ui.opicPlaying : phase === "nomic" ? ui.opicMicOff : failed ? ui.opicSoundOff : ui.opicPressPlay}
      </p>
      {phase === "nomic" ? <PlainButton onClick={() => void startRecording(turn.current)}>{ui.opicRetry}</PlainButton> : null}
      {recording && clock.answered >= MAY_MOVE_S ? <p className="text-body">{ui.opicMayMove}</p> : null}
      {note}
    </ExamFrame>
  );
}
