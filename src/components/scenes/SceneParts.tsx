"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Attempt } from "@/components/speech/Attempt";
import type { Locale, UICopy } from "@/lib/copy";
import { listenOnce } from "@/lib/roleplay/listen";
import { compareToTarget } from "@/lib/roleplay/practice";
import { asWritten, type Piece, type SceneExpression } from "@/lib/scenes/scenes";
import { translateUtterance } from "@/lib/translateUtterance";
import { usePremium } from "@/contexts/PremiumContext";

export type SceneVideoHandle = { play: (from: number, to: number, onEnd?: () => void) => void; pause: () => void };

/**
 * 장면 영상 — 구간만 튼다. 원본은 아래쪽 1/4에 영어 자막이 박혀 있어 그만큼 잘라 넓은 화면으로 보인다
 * (자막은 우리가 켜고 끈다). 누르면 멈춤·다시, 구간이 끝난 뒤엔 그 구간을 한 번 더.
 */
export function SceneVideo({ src, poster, ui, ref, onTime, onFail }: { src: string; poster: string; ui: UICopy; ref: Ref<SceneVideoHandle>; onTime?: (seconds: number) => void; onFail?: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  type Clip = { from: number; to: number; onEnd?: () => void };
  const clip = useRef<Clip | null>(null);
  const last = useRef<Clip | null>(null);
  const time = useRef(onTime);
  useEffect(() => {
    time.current = onTime;
  }, [onTime]);
  const [state, setState] = useState<"still" | "loading" | "on" | "paused" | "ended">("still");

  const run = useCallback((next: Clip) => {
      const node = video.current;
      if (!node) return;
      const { from } = next;
      clip.current = next;
      last.current = next;
      const start = () => {
        node.currentTime = from;
        void node.play().catch(() => setState("paused"));
      };
      setState((now) => (now === "still" ? "loading" : now));
      if (node.readyState >= 1) start();
      else {
        node.addEventListener("loadedmetadata", start, { once: true });
        node.load();
      }
  }, []);
  useImperativeHandle(ref, () => ({
    play: (from, to, onEnd) => run({ from, to, onEnd }),
    pause: () => {
      clip.current = null;
      last.current = null;
      video.current?.pause();
    },
  }), [run]);

  // 구간 끝을 놓치지 않게 화면 그릴 때마다 본다(timeupdate는 1초에 네 번뿐).
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const node = video.current;
      const now = clip.current;
      if (node && now && !node.paused && !node.seeking) {
        time.current?.(node.currentTime);
        if (node.currentTime >= now.to || node.ended) {
          clip.current = null;
          node.pause();
          setState("ended");
          now.onEnd?.();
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
    if (!clip.current) {
      if (last.current) run(last.current);
      return;
    }
    if (node.paused) void node.play().catch(() => undefined);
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
        onPause={() => setState(clip.current ? "paused" : "ended")}
        onError={onFail}
      />
      {/* 첫 그림이 오기 전에는 그 장면 사진. */}
      {state === "still" || state === "loading" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" className={`absolute inset-0 h-full w-full object-cover ${state === "loading" ? "animate-pulse" : ""}`} />
      ) : null}
      {state === "paused" ? (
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

/** 대사 글: 표현은 밝은 밑줄, hide에 든 표현은 빈칸. */
export function LineText({ pieces, hide = false, only }: { pieces: readonly Piece[]; hide?: boolean; only?: number }) {
  return (
    <span dir="ltr" lang="en">
      {pieces.map((piece, index) => {
        const on = piece.x !== null && (only === undefined || only === piece.x);
        if (!on) return <span key={index}>{piece.text}</span>;
        return hide ? (
          <span key={index} data-blank className="mx-0.5 inline-block rounded-lg bg-white/10 align-baseline text-transparent select-none" aria-hidden>
            {piece.text}
          </span>
        ) : (
          <span key={index} className="font-semibold text-platinum underline decoration-warn decoration-2 underline-offset-4">
            {piece.text}
          </span>
        );
      })}
    </span>
  );
}

/**
 * 한 번 말해 보기 — 배운 표현은 빈칸(뜻이 아래에), [보기]를 누르거나 말하고 나면 열린다. 점수는 없고 들린 대로만 보인다.
 */
export function SayBox({
  pieces,
  only,
  expressions,
  line,
  hide,
  ui,
  locale,
  onSaid,
  onReveal,
  children,
}: {
  pieces: readonly Piece[];
  only?: number;
  expressions: readonly SceneExpression[];
  line: string;
  hide: boolean;
  ui: UICopy;
  locale: Locale;
  onSaid?: (heard: string) => void;
  onReveal?: () => void;
  /** 말한 뒤 이어 갈 버튼. */
  children?: React.ReactNode;
}) {
  const { isPremium } = usePremium();
  const [open, setOpen] = useState(!hide);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const endNow = useRef<(() => void) | null>(null);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      endNow.current?.();
    };
  }, []);
  const targets = pieces.filter((piece) => piece.x !== null && (only === undefined || only === piece.x));

  const say = async () => {
    if (listening) {
      endNow.current?.();
      return;
    }
    setListening(true);
    setHeard(null);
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
    if (!got) return;
    setOpen(true);
    onSaid?.(got);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <p dir="ltr" className="text-title leading-relaxed text-ink">
          <LineText pieces={pieces} hide={!open} only={only} />
        </p>
        {targets.map((piece) => (
          <Meaning key={piece.x} text={piece.text} line={line} ko={expressions[piece.x!]?.ko} locale={locale} />
        ))}
      </div>
      {heard ? <Attempt outcomes={compareToTarget(line, asWritten(line, heard)).outcomes} ui={ui} /> : null}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void say()}
          data-say
          className={`min-h-12 flex-1 rounded-full px-5 text-body font-semibold ${listening ? "animate-pulse bg-warn text-canvas" : heard ? "border border-line text-ink" : "tb-btn"}`}
        >
          {listening ? ui.roleplayPracticeListening : ui.scriptSay}
        </button>
        {!open && !listening ? (
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              onReveal?.();
            }}
            className="min-h-12 px-3 text-body text-slate-400"
          >
            {ui.flipReveal}
          </button>
        ) : null}
        {listening ? null : children}
      </div>
    </div>
  );
}

/** 본 영상·본 장면 — 그림 오른쪽 위 ✓(그림 칸은 relative). */
export function SeenMark({ label }: { label: string }) {
  return (
    <span role="img" aria-label={label} title={label} className="absolute end-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-note font-bold text-white">
      ✓
    </span>
  );
}
