"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { LineText, Meaning, SayLine, SceneVideo, type SceneVideoHandle } from "@/components/scenes/SceneParts";
import type { Locale, UICopy } from "@/lib/copy";
import { clipOf, finishClip, lineAt, loadClip, nextClip, openClip, piecesOf, readKorean, readPlace, restFrom, spanOf, stillOf, writeKorean, type ClipData } from "@/lib/scenes/scenes";

/** 영상 하나 — 위에 영상, 아래에 대사. 열면 처음부터 끝까지 돌고, 대사를 누르면 그 줄만 튼다. */
export function ScenePlayer({ start, ui, locale, onClose }: { start: string; ui: UICopy; locale: Locale; onClose: () => void }) {
  const [id, setId] = useState(start);
  const [data, setData] = useState<ClipData | "failed" | null>(null);
  const [tries, setTries] = useState(0);
  const [korean, setKorean] = useState(readKorean);

  useEffect(() => {
    let live = true;
    loadClip(id).then(
      (got) => live && setData(got),
      () => live && setData("failed"),
    );
    return () => {
      live = false;
    };
  }, [id, tries]);
  const fail = useCallback(() => setData("failed"), []);

  return (
    <FullScreenLayer>
      <header className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label={ui.guideClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-title text-slate-400">
          ✕
        </button>
        <h2 dir="ltr" lang="en" className="min-w-0 flex-1 truncate text-body font-semibold text-ink rtl:text-end">
          {clipOf(id)!.say}
        </h2>
        {/* 미리 써 둔 해석은 한국어뿐 — 다른 앱 언어는 누른 줄에만 번역이 붙는다. */}
        {locale === "ko" ? (
          <button
            type="button"
            role="switch"
            aria-checked={korean}
            onClick={() => {
              setKorean(!korean);
              writeKorean(!korean);
            }}
            className={`min-h-10 shrink-0 px-2 text-body ${korean ? "font-semibold text-platinum" : "text-slate-500"}`}
          >
            {ui.translation}
          </button>
        ) : null}
      </header>
      {data === "failed" ? (
        <button
          type="button"
          onClick={() => {
            setData(null);
            setTries((n) => n + 1);
          }}
          className="m-auto px-8 text-body text-slate-400"
        >
          {ui.sceneLoadFailed}
        </button>
      ) : data?.id === id ? (
        <Stage
          key={id}
          data={data}
          korean={korean}
          ui={ui}
          locale={locale}
          onNext={(next) => {
            finishClip(id);
            openClip(next);
            setId(next);
          }}
          onFail={fail}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={stillOf(id)} alt="" className="aspect-[64/27] w-full max-w-3xl animate-pulse self-center object-cover" />
      )}
    </FullScreenLayer>
  );
}

function Stage({ data, korean, ui, locale, onNext, onFail }: { data: ClipData; korean: boolean; ui: UICopy; locale: Locale; onNext: (id: string) => void; onFail: () => void }) {
  const video = useRef<SceneVideoHandle>(null);
  const [line, setLine] = useState(-1);
  /** 누른 줄 — 그 줄에만 따라 말하기가 붙는다. 이어 볼 때는 없음. */
  const [open, setOpen] = useState(-1);
  const shown = open === -1 ? line : open;
  const now = useRef<HTMLLIElement>(null);
  const next = clipOf(nextClip(data.id, readPlace().seen))!;

  const playOn = useCallback(
    (from: number) => {
      setOpen(-1);
      video.current?.play(restFrom(data.p, from), () => finishClip(data.id));
    },
    [data],
  );
  useEffect(() => {
    video.current?.play(restFrom(data.p, 0), () => finishClip(data.id));
  }, [data]);
  // 이어 보는 동안에는 지금 말하는 줄을 따라간다. 누른 줄은 이미 보이는 자리라 움직이지 않는다.
  useEffect(() => {
    if (open === -1) now.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [line, open]);

  return (
    <>
      <div className="mx-auto w-full max-w-3xl shrink-0">
        <SceneVideo ref={video} src={data.video} poster={stillOf(data.id)} ui={ui} onTime={(seconds) => setLine(lineAt(data.lines, seconds))} onMore={() => playOn(video.current?.time() ?? 0)} onFail={onFail} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto w-full max-w-3xl">
          <ol className="flex flex-col py-2">
            {data.lines.map((row, index) => {
              const chosen = open === index;
              const notes = data.x.filter((expression) => expression.l === index);
              return (
                <li key={index} ref={index === shown ? now : undefined} data-line={index} className={`px-5 py-3 ${index === shown ? "bg-white/5" : ""}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(index);
                      const span = spanOf(data, index);
                      if (!span) return;
                      video.current?.play([span]);
                    }}
                    className="block w-full text-start"
                  >
                    <span dir="ltr" className="block text-start">
                      <span dir="auto" className="block text-caption text-slate-500">
                        {row.w}
                      </span>
                      <span className="block text-title leading-relaxed text-ink">
                        <LineText pieces={piecesOf(data, index)} />
                      </span>
                    </span>
                    {locale === "ko" && korean ? <span className="mt-0.5 block text-body text-slate-400">{row.k}</span> : null}
                  </button>
                  {locale !== "ko" && chosen ? <Meaning text={row.t} locale={locale} /> : null}
                  {locale === "ko" || (chosen && locale !== "en")
                    ? notes.map((expression) => {
                        const text = row.t.slice(expression.a, expression.b);
                        return (
                          <div key={expression.a} data-expression className="mt-2 flex gap-2.5 rounded-xl bg-warn/10 px-3 py-2.5">
                            <span aria-hidden className="text-body">📕</span>
                            <div className="min-w-0">
                              <p dir="ltr" lang="en" className="text-body font-semibold text-ink rtl:text-end">
                                {text}
                              </p>
                              <Meaning text={text} line={row.t} ko={expression.ko} locale={locale} className="text-body text-slate-200" />
                              {locale === "ko" ? <p className="text-note text-slate-400">{expression.n}</p> : null}
                            </div>
                          </div>
                        );
                      })
                    : null}
                  {chosen ? (
                    <div className="mt-3 flex flex-col gap-3">
                      {locale === "ko" && row.v ? (
                        <p className="flex flex-wrap gap-x-4 gap-y-1 text-note text-slate-400">
                          {row.v.map(([word, meaning]) => (
                            <span key={word}>
                              <span lang="en" className="text-slate-200">
                                {word}
                              </span>{" "}
                              {meaning}
                            </span>
                          ))}
                        </p>
                      ) : null}
                      <SayLine line={row.t} ui={ui} onStart={() => video.current?.pause()} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
          <button type="button" data-next-scene={next.id} onClick={() => onNext(next.id)} className="flex w-full items-center gap-4 border-t border-line px-5 pt-5 text-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={stillOf(next.id)} alt="" className="aspect-video w-32 shrink-0 rounded-xl object-cover" />
            <span className="min-w-0">
              <span className="block text-caption text-slate-400">{ui.sceneNext}</span>
              <span dir="ltr" lang="en" className="block text-title font-semibold text-ink rtl:text-end">
                {next.say}
              </span>
            </span>
          </button>
        </div>
      </div>
    </>
  );
}
