"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Attempt } from "@/components/speech/Attempt";
import type { Locale, UICopy } from "@/lib/copy";
import { listenOnce } from "@/lib/roleplay/listen";
import { compareToTarget } from "@/lib/roleplay/practice";
import { asWritten, type Piece, type Span } from "@/lib/scenes/scenes";
import { translateUtterance } from "@/lib/translateUtterance";
import { usePremium } from "@/contexts/PremiumContext";

export type SceneVideoHandle = { play: (spans: Span[], onEnd?: () => void) => void; pause: () => void; time: () => number };

/**
 * 영상 — 주어진 구간들만 차례로 튼다. 원본은 아래쪽 1/4에 영어 자막이 박혀 있어 그만큼 잘라 넓은 화면으로 보인다.
 * 누르면 멈춤·다시, 구간이 끝난 뒤에 누르면 onMore(이어 볼 곳은 부르는 쪽이 정함).
 */
export function SceneVideo({ src, poster, ui, ref, onTime, onMore, onFail }: { src: string; poster: string; ui: UICopy; ref: Ref<SceneVideoHandle>; onTime: (seconds: number) => void; onMore: () => void; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const run = useRef<{ spans: Span[]; at: number; onEnd?: () => void } | null>(null);
  const time = useRef(onTime);
  useEffect(() => {
    time.current = onTime;
  }, [onTime]);
  const [state, setState] = useState<"still" | "loading" | "on" | "paused" | "ended">("still");

  const play = useCallback((spans: Span[], onEnd?: () => void) => {
    const node = video.current;
    if (!node || !spans.length) return;
    const now = { spans, at: 0, onEnd };
    run.current = now;
    const start = () => {
      if (run.current !== now) return;
      node.currentTime = spans[0]![0];
      void node.play().catch(() => setState("paused"));
    };
    setState((was) => (was === "still" ? "loading" : was));
    if (node.readyState >= 1) start();
    else {
      node.addEventListener("loadedmetadata", start, { once: true });
      node.load();
    }
  }, []);
  useImperativeHandle(ref, () => ({ play, pause: () => video.current?.pause(), time: () => video.current?.currentTime ?? 0 }), [play]);

  // 구간 끝을 놓치지 않게 화면 그릴 때마다 본다(timeupdate는 1초에 네 번뿐).
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const node = video.current;
      const now = run.current;
      if (node && now && !node.paused && !node.seeking) {
        time.current(node.currentTime);
        if (node.currentTime >= now.spans[now.at]![1] || node.ended) {
          const next = now.spans[now.at + 1];
          if (next) {
            now.at += 1;
            node.currentTime = next[0];
          } else {
            run.current = null;
            node.pause();
            setState("ended");
            now.onEnd?.();
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const away = () => {
      if (document.hidden) video.current?.pause();
    };
    document.addEventListener("visibilitychange", away);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", away);
    };
  }, []);

  const toggle = () => {
    const node = video.current;
    if (!node) return;
    if (!run.current) onMore();
    else if (node.paused) void node.play().catch(() => undefined);
    else node.pause();
  };

  return (
    <button type="button" onClick={toggle} aria-label={ui.sceneWatch} data-scene-video={state} className="relative block aspect-[64/27] w-full overflow-hidden bg-black">
      <video
        ref={video}
        src={src}
        playsInline
        preload="metadata"
        className="absolute inset-x-0 top-0 w-full"
        onPlaying={() => setState("on")}
        onWaiting={() => setState("loading")}
        onPause={() => setState(run.current ? "paused" : "ended")}
        onError={onFail}
      />
      {/* 첫 그림이 오기 전에는 그 영상의 사진. */}
      {state === "still" || state === "loading" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" className={`absolute inset-0 h-full w-full object-cover ${state === "loading" ? "animate-pulse" : ""}`} />
      ) : null}
      {state === "paused" || state === "ended" ? (
        <span aria-hidden className="absolute inset-0 grid place-items-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-black/55 ps-1 text-heading text-white">▶</span>
        </span>
      ) : null}
    </button>
  );
}

const meanings = new Map<string, string>();
/** 말의 뜻(앱 언어). 한국어 뜻이 있으면 그것, 없으면 번역해 이번 실행 동안만 둔다. 못 받으면 아무것도 안 보인다. */
export function Meaning({ text, line, ko, locale, className }: { text: string; line?: string; ko?: string; locale: Locale; className?: string }) {
  const ready = locale === "ko" && ko ? ko : meanings.get(`${locale}|${text}`);
  const [got, setGot] = useState<{ of: string; value: string } | null>(null);
  useEffect(() => {
    if (ready || locale === "en") return;
    let live = true;
    void translateUtterance({ text, locale, targetLanguage: "en", sourceType: "subtitle", context: line && line !== text ? [line] : undefined })
      .then((value) => {
        if (!value) return;
        meanings.set(`${locale}|${text}`, value);
        if (live) setGot({ of: text, value });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ready, text, line, locale]);
  const shown = ready ?? (got?.of === text ? got.value : null);
  return shown ? (
    <p dir="auto" className={className ?? "text-body text-slate-400"}>
      {shown}
    </p>
  ) : null;
}

/** 대사 글 — 아래에 설명이 붙은 표현은 굵은 밑줄. */
export function LineText({ pieces }: { pieces: readonly Piece[] }) {
  return (
    <span dir="ltr" lang="en">
      {pieces.map((piece, index) =>
        piece.x === null ? (
          <span key={index}>{piece.text}</span>
        ) : (
          <span key={index} className="font-semibold underline decoration-warn decoration-2 underline-offset-4">
            {piece.text}
          </span>
        ),
      )}
    </span>
  );
}

/** 따라 말하기 — 🎤을 누르고 그 줄을 말하면 들린 대로 보인다. 점수는 없다. */
export function SayLine({ line, ui, onStart }: { line: string; ui: UICopy; onStart: () => void }) {
  const { isPremium } = usePremium();
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const endNow = useRef<(() => void) | null>(null);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      endNow.current?.();
    };
  }, []);

  const say = async () => {
    if (listening) {
      endNow.current?.();
      return;
    }
    onStart();
    setListening(true);
    setHeard("");
    let got = "";
    try {
      got = (await listenOnce({ language: "en", isPremium, onReady: (end) => (endNow.current = end) })).heard;
    } catch {
      // 마이크를 안 주면 들린 것 없음으로.
    }
    endNow.current = null;
    if (!live.current) return;
    setListening(false);
    setHeard(got);
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => void say()}
        data-say
        aria-label={listening ? ui.roleplayPracticeListening : ui.scriptSay}
        aria-pressed={listening}
        className={`grid h-12 w-12 place-items-center rounded-full text-title ${listening ? "animate-pulse bg-warn" : "bg-white/10"}`}
      >
        <span aria-hidden>🎤</span>
      </button>
      {heard ? <Attempt outcomes={compareToTarget(line, asWritten(line, heard)).outcomes} ui={ui} /> : null}
    </div>
  );
}

/** 본 영상 — 그림 오른쪽 위 ✓(그림 칸은 relative). */
export function SeenMark({ label }: { label: string }) {
  return (
    <span role="img" aria-label={label} title={label} className="absolute end-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-note font-bold text-white">
      ✓
    </span>
  );
}
