"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Locale, UICopy } from "@/lib/copy";
import { EXPRESSION_MARK, LEARNED_TEXT, LearnedMark } from "@/components/Controls";
import { stillOf, type Clip, type Piece, type Span } from "@/lib/scenes/scenes";
import { translateUtterance } from "@/lib/translateUtterance";

export type SceneVideoHandle = { play: (spans: Span[], onEnd?: () => void, again?: () => boolean) => void; pause: () => void; time: () => number };

/**
 * 영상 — 주어진 구간들만 차례로 튼다. again이 참이면 끝에서 처음으로 돌아가 되풀이한다. 화면은 자르지 않고 전체를 보인다(원본 아래쪽에 박힌 영어 자막도 그대로).
 * 누르면 멈춤·다시, 구간이 끝난 뒤에 누르면 onMore(이어 볼 곳은 부르는 쪽이 정함).
 */
export function SceneVideo({ src, poster, ui, ref, onTime, onMore, onFail }: { src: string; poster: string; ui: UICopy; ref: Ref<SceneVideoHandle>; onTime: (seconds: number) => void; onMore: () => void; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const run = useRef<{ spans: Span[]; at: number; onEnd?: () => void; again?: () => boolean } | null>(null);
  const time = useRef(onTime);
  useEffect(() => {
    time.current = onTime;
  }, [onTime]);
  const [state, setState] = useState<"still" | "loading" | "on" | "paused" | "ended">("still");

  const play = useCallback((spans: Span[], onEnd?: () => void, again?: () => boolean) => {
    const node = video.current;
    if (!node || !spans.length) return;
    const now = { spans, at: 0, onEnd, again };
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

  // 구간 끝은 짧은 간격으로 본다. 화면 그릴 때(requestAnimationFrame)만 보면 그리기가 쉬는 동안 소리가 다음 말로 넘어가고, timeupdate는 1초에 네 번뿐이다.
  useEffect(() => {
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
          } else if (now.again?.() && !node.ended) {
            now.at = 0;
            node.currentTime = now.spans[0]![0];
          } else {
            run.current = null;
            node.pause();
            setState("ended");
            now.onEnd?.();
          }
        }
      }
    };
    const timer = setInterval(tick, 25);
    const away = () => {
      if (document.hidden) video.current?.pause();
    };
    document.addEventListener("visibilitychange", away);
    return () => {
      clearInterval(timer);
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
    <button type="button" onClick={toggle} aria-label={ui.sceneWatch} data-scene-video={state} className="relative block aspect-video max-h-[50dvh] w-full overflow-hidden bg-black">
      <video
        ref={video}
        src={src}
        playsInline
        preload="metadata"
        className="absolute inset-0 h-full w-full object-contain"
        onPlaying={() => setState("on")}
        onWaiting={() => setState("loading")}
        onPause={() => setState(run.current ? "paused" : "ended")}
        onError={onFail}
      />
      {/* 첫 그림이 오기 전에는 그 영상의 사진 — 아래쪽 1/4이 잘린 그림이라 영상의 그 자리에 맞춰 위에 붙인다. */}
      {state === "still" || state === "loading" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" className={`absolute inset-0 h-full w-full object-contain object-top ${state === "loading" ? "animate-pulse" : ""}`} />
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
/** 그 말의 뜻을 한 번 — 저장할 때. 못 받으면 null. */
export async function meaningOf(text: string, line: string, ko: string, locale: Locale): Promise<string | null> {
  if (locale === "ko") return ko;
  if (locale === "en") return text;
  const kept = meanings.get(`${locale}|${text}`);
  if (kept) return kept;
  const value = await translateUtterance({ text, locale, targetLanguage: "en", sourceType: "subtitle", context: line !== text ? [line] : undefined }).catch(() => null);
  if (value) meanings.set(`${locale}|${text}`, value);
  return value || null;
}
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

/** 대사 글 — 아래에 설명이 붙은 표현은 글자 뒤에 옅은 강조(사용자 2027-01-01). */
export function LineText({ pieces }: { pieces: readonly Piece[] }) {
  return (
    <span dir="ltr" lang="en">
      {pieces.map((piece, index) =>
        piece.x === null ? (
          <span key={index}>{piece.text}</span>
        ) : (
          <span key={index} className={`${EXPRESSION_MARK} font-semibold`}>
            {piece.text}
          </span>
        ),
      )}
    </span>
  );
}

/** 영상 한 줄 — 그림과 제목. 묶음 안의 목록과 다음 영상. */
export function ClipRow({ clip, learned, day, onClick, ...data }: { clip: Clip; /** 본 영상이면 `ui.learnedMark`. */ learned?: string; /** 본 날 — `studiedDay`. */ day?: string; onClick: () => void; [key: `data-${string}`]: string | undefined }) {
  return (
    <button type="button" data-clip={clip.id} {...data} onClick={onClick} className="flex w-full items-center gap-3.5 text-start">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={stillOf(clip.id)} alt="" loading="lazy" className={`aspect-[7/4] w-34 shrink-0 rounded-xl object-cover ${learned ? "opacity-50" : ""}`} />
      <span className="min-w-0 flex-1">
        <span dir="ltr" lang="en" className={`block text-chat font-semibold rtl:text-end ${learned ? LEARNED_TEXT : "text-ink"}`}>
          {clip.say}
        </span>
        {day ? <span className="mt-1 block text-note text-slate-400">{day}</span> : null}
      </span>
      {learned ? <LearnedMark label={learned} /> : null}
    </button>
  );
}
