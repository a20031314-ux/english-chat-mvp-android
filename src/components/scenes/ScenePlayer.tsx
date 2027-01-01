"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { CALL_BUTTON, ICON_BUTTON, IconButton, LineIcon } from "@/components/Controls";
import { ClipRow, LineText, Meaning, meaningOf, SceneVideo, type SceneVideoHandle } from "@/components/scenes/SceneParts";
import { YouTubeVideo } from "@/components/scenes/YouTubeVideo";
import { sendAppIntent } from "@/lib/appIntents";
import type { Locale, UICopy } from "@/lib/copy";
import { voiceCallAvailable } from "@/lib/platform";
import { callScene, clipOf, finishClip, lineAt, loadClip, nextClip, openClip, piecesOf, readKorean, readPlace, restFrom, spanOf, stillOf, together, writeKorean, type ClipData, type SceneExpression } from "@/lib/scenes/scenes";
import { studiedDay } from "@/lib/studied";
import { useStudied } from "@/lib/useStudied";
import { dropLine, keepVocabulary, loadVocabulary, normalizeVocabHeadword, saveWithLine, vocabularyKey } from "@/lib/vocabulary";

/** 영상 하나 — 위에 영상, 아래에 대사. 열면 처음부터 끝까지 돌고, 대사를 누르면 그 줄만 틀고 그 줄의 표현과 반복·저장이 나온다. 끝에는 그 상황의 통화와 다음 영상. */
export function ScenePlayer({ start, line, ui, locale, onClose }: { start: string; /** 이 줄부터 — MY에서 저장한 문장으로 올 때. */ line?: number; ui: UICopy; locale: Locale; onClose: () => void }) {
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
      <header className="flex shrink-0 items-center gap-1 px-1 pt-[env(safe-area-inset-top)]">
        <IconButton name="close" label={ui.guideClose} onClick={onClose} />
        <h2 dir="ltr" lang="en" className="min-w-0 flex-1 truncate text-chat font-semibold text-ink rtl:text-end">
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
            className={`min-h-13 shrink-0 px-3 text-chat ${korean ? "font-semibold text-info" : "text-slate-400"}`}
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
          from={id === start ? line : undefined}
          korean={korean}
          ui={ui}
          locale={locale}
          onNext={(next) => {
            finishClip(id);
            openClip(next);
            setId(next);
          }}
          onCall={() => {
            finishClip(id);
            onClose();
            sendAppIntent("startCall", { scene: callScene(clipOf(id)!, data.c!) });
          }}
          onFail={fail}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={stillOf(id)} alt="" className={`aspect-video max-h-[50dvh] w-full max-w-3xl animate-pulse self-center ${id.startsWith("yt-") ? "object-cover" : "object-contain object-top"}`} />
      )}
    </FullScreenLayer>
  );
}

function Stage({ data, from, korean, ui, locale, onNext, onCall, onFail }: { data: ClipData; from?: number; korean: boolean; ui: UICopy; locale: Locale; onNext: (id: string) => void; onCall: () => void; onFail: () => void }) {
  const video = useRef<SceneVideoHandle>(null);
  const [line, setLine] = useState(-1);
  /** 누른 줄 — 그 줄만 튼다. 이어 볼 때는 없음. */
  const [open, setOpen] = useState(from ?? -1);
  // 켜 두면 누른 줄을 되풀이한다. 다른 줄을 눌러도 이어진다.
  const [loop, setLoop] = useState(false);
  const looping = useRef(false);
  const shown = open === -1 ? line : open;
  const now = useRef<HTMLLIElement>(null);
  const studied = useStudied();
  const next = clipOf(nextClip(data.id, readPlace().seen))!;

  const playOn = useCallback(
    (from: number) => {
      setOpen(-1);
      video.current?.play(restFrom(data.p, from), () => finishClip(data.id));
    },
    [data],
  );
  const playLine = useCallback(
    (index: number) => {
      setOpen(index);
      const span = spanOf(data, index);
      // 소리를 찾을 수 없는 줄이면 돌던 것을 멈춘다 — 그대로 두면 다음 말이 이어진다.
      if (span) video.current?.play([span], undefined, () => looping.current);
      else video.current?.pause();
    },
    [data],
  );
  const toggleLoop = () => {
    looping.current = !loop;
    setLoop(!loop);
    if (!loop) playLine(open);
  };
  useEffect(() => {
    const span = from === undefined ? null : spanOf(data, from);
    video.current?.play(span ? [span] : restFrom(data.p, 0), span ? undefined : () => finishClip(data.id));
    if (from !== undefined) now.current?.scrollIntoView({ block: "center" });
  }, [data, from]);
  // 이어 보는 동안에는 지금 말하는 줄을 따라간다. 누른 줄은 이미 보이는 자리라 움직이지 않는다.
  useEffect(() => {
    if (open === -1) now.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [line, open]);

  return (
    <>
      <div className="mx-auto w-full max-w-3xl shrink-0">
        {data.yt ? (
          <YouTubeVideo ref={video} id={data.yt} onTime={(seconds) => setLine(lineAt(data.lines, seconds))} onMore={() => playOn(video.current?.time() ?? 0)} onFail={onFail} />
        ) : (
          <SceneVideo ref={video} src={data.video!} poster={stillOf(data.id)} ui={ui} onTime={(seconds) => setLine(lineAt(data.lines, seconds))} onMore={() => playOn(video.current?.time() ?? 0)} onFail={onFail} />
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto w-full max-w-3xl">
          <ol className="flex flex-col py-2">
            {data.lines.map((row, index) => {
              const chosen = open === index;
              const notes = data.x.filter((expression) => expression.l === index);
              return (
                <li key={index} ref={index === shown ? now : undefined} data-line={index} className={`px-4 py-3 ${together(data, index, shown) ? "bg-surface-raised" : ""}`}>
                  <button
                    type="button"
                    onClick={() => playLine(index)}
                    className="block w-full text-start"
                  >
                    <span dir="ltr" className="block text-start">
                      {row.w ? (
                        <span dir="auto" className="block text-note text-slate-400">
                          {row.w}
                        </span>
                      ) : null}
                      <span className="block text-title leading-relaxed text-ink">
                        <LineText pieces={piecesOf(data, index)} />
                      </span>
                    </span>
                    {locale === "ko" && korean ? <span className="mt-1 block text-chat text-slate-300">{row.k}</span> : null}
                  </button>
                  {locale !== "ko" && chosen ? <Meaning text={row.t} locale={locale} /> : null}
                  {chosen
                    ? notes.map((expression) => {
                        const text = row.t.slice(expression.a, expression.b);
                        return (
                          <div key={expression.a} data-expression className="mt-3 flex flex-col gap-0.5 rounded-xl bg-warn/10 px-3.5 py-3">
                            <p dir="ltr" lang="en" className="text-chat font-semibold text-ink rtl:text-end">
                              {text}
                            </p>
                            <Meaning text={text} line={row.t} ko={expression.ko} locale={locale} className="text-chat text-ink" />
                            {locale === "ko" ? <p className="text-note text-slate-300">{expression.n}</p> : null}
                          </div>
                        );
                      })
                    : null}
                  {chosen && locale === "ko" && row.v ? (
                    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-note text-slate-400">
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
                  {chosen ? (
                    <div className="-mb-2 -ms-2.5 mt-1 flex gap-3">
                      {spanOf(data, index) ? (
                        <button type="button" data-scene-loop aria-label={ui.sceneRepeat} title={ui.sceneRepeat} aria-pressed={loop} onClick={toggleLoop} className={loop ? ICON_BUTTON.replace("text-info", "text-pick") : ICON_BUTTON}>
                          <LineIcon name="again" />
                        </button>
                      ) : null}
                      {notes.length ? <SaveLine key={index} data={data} index={index} notes={notes} ui={ui} locale={locale} /> : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
          <div className="flex flex-col gap-8 border-t border-line px-4 pt-5">
            {data.by ? (
              <footer data-scene-source className="-mb-2 text-note text-slate-400">
                <p dir="ltr" lang="en" className="rtl:text-end">
                  {data.by.name}.{" "}
                  <a href={`https://www.youtube.com/watch?v=${data.yt}`} target="_blank" rel="noreferrer" className="text-info underline underline-offset-4">
                    {data.by.title}
                  </a>
                  {". "}
                  <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer" className="text-info underline underline-offset-4">
                    CC BY 3.0
                  </a>
                </p>
                <p>{ui.sceneChanged}</p>
              </footer>
            ) : null}
            {data.c && voiceCallAvailable() ? (
              <section data-scene-call className="flex flex-col gap-3">
                <h2 dir="auto" className="text-title font-bold text-ink">{locale === "ko" ? data.c.title : clipOf(data.id)!.say}</h2>
                <button type="button" data-call-door onClick={onCall} className={CALL_BUTTON}>{ui.homeTabCall}</button>
              </section>
            ) : null}
            <section className="flex flex-col gap-3">
              <h2 className="text-title font-bold text-ink">{ui.sceneNext}</h2>
              <ClipRow clip={next} data-next-scene={next.id} learned={readPlace().seen.includes(next.id) ? ui.learnedMark : undefined} day={studiedDay(studied("clip", next.id)?.last ?? 0, locale)} onClick={() => onNext(next.id)} />
            </section>
          </div>
        </div>
      </div>
    </>
  );
}

/** 이 줄의 표현을 저장한 단어에 — 이 대사가 예문으로 남고, MY에서 이 줄로 돌아온다. */
function SaveLine({ data, index, notes, ui, locale }: { data: ClipData; index: number; notes: readonly SceneExpression[]; ui: UICopy; locale: Locale }) {
  const row = data.lines[index]!;
  const words = notes.map(({ a, b, ko }) => ({ a, b, ko, text: row.t.slice(a, b), word: normalizeVocabHeadword(row.t.slice(a, b)) }));
  const kept = () => {
    const entries = loadVocabulary();
    return words.every(({ word }) => entries.some((one) => vocabularyKey(one) === vocabularyKey({ word, languageCode: "en" }) && one.lines?.some((line) => line.text === row.t)));
  };
  const [saved, setSaved] = useState(kept);
  const toggle = async () => {
    if (saved) {
      keepVocabulary(words.reduce((entries, { word }) => dropLine(entries, word, "en", row.t), loadVocabulary()));
      return setSaved(false);
    }
    const found = await Promise.all(words.map(({ text, ko }) => meaningOf(text, row.t, ko, locale)));
    const from = { at: "scene" as const, id: data.id, s: index, title: clipOf(data.id)!.say };
    keepVocabulary(
      words.reduce((entries, { a, b, word }, n) => (found[n] ? saveWithLine(entries, { word, gloss: found[n] }, "en", { text: row.t, mark: [a, b], ko: row.k, at: Date.now(), from }) : entries), loadVocabulary()),
    );
    setSaved(kept());
  };
  return <IconButton name="bookmark" data-scene-save={saved} label={saved ? ui.vocabSaved : ui.vocabSave} filled={saved} onClick={() => void toggle()} />;
}
