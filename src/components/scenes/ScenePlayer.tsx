"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { LineText, Meaning, SayBox, SceneVideo, SeenMark, type SceneVideoHandle } from "@/components/scenes/SceneParts";
import type { Locale, UICopy } from "@/lib/copy";
import {
  addAgain,
  dropAgain,
  episodeOf,
  finishEpisode,
  lineAt,
  loadEpisode,
  markSeen,
  missedIn,
  piecesOf,
  readPlace,
  rolesOf,
  saveScene,
  stillOf,
  turnsOf,
  type Again,
  type EpisodeData,
  type Piece,
  type Scene,
  type Turn,
} from "@/lib/scenes/scenes";

type Step = "watch" | "expressions" | "role";

/** 한 편 — 장면마다 [장면 보기 → 표현 → 역할 맡기]. 위 이름을 누르면 어느 차례든 바로 간다. */
export function ScenePlayer({ start, ui, locale, onClose }: { start: { ep: string; scene: number }; ui: UICopy; locale: Locale; onClose: () => void }) {
  const [spot, setSpot] = useState(start);
  const [data, setData] = useState<EpisodeData | "failed" | null>(null);
  const [tries, setTries] = useState(0);
  const [nextUp, setNextUp] = useState<string | null>(null);
  const episode = episodeOf(spot.ep)!;

  useEffect(() => {
    let live = true;
    loadEpisode(spot.ep).then(
      (got) => live && setData(got),
      () => live && setData("failed"),
    );
    return () => {
      live = false;
    };
  }, [spot.ep, tries]);

  const go = (ep: string, scene: number) => {
    saveScene(ep, scene);
    if (ep !== spot.ep) setData(null);
    setNextUp(null);
    setSpot({ ep, scene });
  };
  const loaded = data && data !== "failed" && data.id === spot.ep ? data : null;

  return (
    <FullScreenLayer>
      <header className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label={ui.guideClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-title text-slate-400">
          ✕
        </button>
        <h2 dir="ltr" lang="en" className="min-w-0 flex-1 truncate text-body font-semibold text-ink rtl:text-end">
          {episode.say}
        </h2>
      </header>
      {data === "failed" ? (
        <button type="button" onClick={() => { setData(null); setTries((n) => n + 1); }} className="m-auto px-8 text-body text-slate-400">
          {ui.sceneLoadFailed}
        </button>
      ) : nextUp ? (
        <NextEpisode id={nextUp} ui={ui} onOpen={() => go(nextUp, 0)} />
      ) : loaded ? (
        <SceneStage
          key={`${spot.ep}-${spot.scene}`}
          data={loaded}
          at={spot.scene}
          ui={ui}
          locale={locale}
          onScene={(scene) => go(spot.ep, scene)}
          onDone={() => (spot.scene + 1 < loaded.scenes.length ? go(spot.ep, spot.scene + 1) : setNextUp(finishEpisode(spot.ep)))}
          onFail={() => setData("failed")}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={stillOf(spot.ep, spot.scene)} alt="" className="aspect-[64/27] w-full max-w-3xl animate-pulse self-center object-cover" />
      )}
    </FullScreenLayer>
  );
}

function NextEpisode({ id, ui, onOpen }: { id: string; ui: UICopy; onOpen: () => void }) {
  const episode = episodeOf(id)!;
  return (
    <button type="button" onClick={onOpen} data-next-episode={id} className="m-auto w-full max-w-3xl text-start">
      <span className="block px-5 pb-3 text-caption text-slate-400">{ui.sceneNextStory}</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={stillOf(id)} alt="" className="aspect-[64/27] w-full object-cover" />
      <span dir="ltr" lang="en" className="block px-5 pt-4 text-heading font-semibold text-ink rtl:text-end">
        {episode.say}
      </span>
    </button>
  );
}

function SceneStage({
  data,
  at,
  ui,
  locale,
  onScene,
  onDone,
  onFail,
}: {
  data: EpisodeData;
  at: number;
  ui: UICopy;
  locale: Locale;
  onScene: (scene: number) => void;
  onDone: () => void;
  onFail: () => void;
}) {
  const scene = data.scenes[at]!;
  const last = at === data.scenes.length - 1;
  const roles = rolesOf(scene);
  const steps: { id: Step; name: string }[] = [
    { id: "watch", name: ui.sceneWatch },
    ...(scene.x.length ? [{ id: "expressions" as const, name: ui.partExpression }] : []),
    ...(roles.length ? [{ id: "role" as const, name: ui.sceneRole }] : []),
  ];
  const [step, setStep] = useState<Step>("watch");
  /** 같은 차례를 다시 누르면 처음부터. */
  const [round, setRound] = useState(0);
  const video = useRef<SceneVideoHandle>(null);
  const [line, setLine] = useState(-1);
  const [other, setOther] = useState<{ src: string; poster: string; from: number; to: number } | null>(null);

  /** 이 편에서 본 장면 — 그림에 ✓. */
  const [seen, setSeen] = useState(() => readPlace().seen[data.id] ?? []);

  const enter = useCallback((next: Step) => {
    if (next !== "watch") {
      markSeen(data.id, at);
      setSeen(readPlace().seen[data.id] ?? []);
    }
    video.current?.pause();
    setOther(null);
    setLine(-1);
    setStep(next);
    setRound((n) => n + 1);
  }, [data.id, at]);
  const after = steps[steps.findIndex((row) => row.id === step) + 1]?.id;
  const onward = () => {
    if (after) return enter(after);
    markSeen(data.id, at);
    onDone();
  };
  const play = useCallback((from: number, to: number, onEnd?: () => void) => {
    setOther(null);
    video.current?.play(from, to, onEnd);
  }, []);
  const playOther = async ([ep, sceneAt, lineIndex]: [string, number, number]) => {
    video.current?.pause();
    const got = await loadEpisode(ep).catch(() => null);
    const row = got?.scenes[sceneAt]?.lines[lineIndex];
    if (got && row?.s !== undefined && row.e !== undefined) setOther({ src: got.video, poster: stillOf(ep, sceneAt), from: Math.max(0, row.s - 0.2), to: row.e + 0.3 });
  };

  return (
    <>
      <div className="relative mx-auto w-full max-w-3xl shrink-0">
        <SceneVideo ref={video} src={data.video} poster={stillOf(data.id, at)} ui={ui} onTime={(seconds) => setLine(lineAt(scene.lines, seconds))} onFail={onFail} />
        {other ? (
          <div className="absolute inset-0">
            <OtherClip key={other.src + other.from} {...other} ui={ui} onEnd={() => setOther(null)} />
          </div>
        ) : null}
      </div>
      <nav className="mx-auto flex w-full max-w-3xl shrink-0 gap-6 border-b border-line px-5">
        {steps.map((row) => (
          <button
            key={row.id}
            type="button"
            aria-current={row.id === step ? "step" : undefined}
            onClick={() => enter(row.id)}
            className={`min-h-12 border-b-2 text-body ${row.id === step ? "border-platinum font-semibold text-ink" : "border-transparent text-slate-500"}`}
          >
            {row.name}
          </button>
        ))}
      </nav>
      <div className="min-h-0 flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-5 py-5">
          {step === "watch" ? (
            <Watch key={round} data={data} at={at} seen={seen} line={line} ui={ui} locale={locale} play={play} onScene={onScene} onEnd={onward} />
          ) : step === "expressions" ? (
            <Expressions key={round} scene={scene} ui={ui} locale={locale} play={play} onOther={playOther} onEnd={onward} />
          ) : (
            <Role key={round} data={data} at={at} line={line} roles={roles} ui={ui} locale={locale} play={play} last={last} onEnd={onDone} />
          )}
        </div>
      </div>
    </>
  );
}

/** 다른 편에서 같은 말이 나오는 한 줄 — 이 장면 영상 위에 잠깐. */
function OtherClip({ src, poster, from, to, ui, onEnd }: { src: string; poster: string; from: number; to: number; ui: UICopy; onEnd: () => void }) {
  const video = useRef<SceneVideoHandle>(null);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  }, [onEnd]);
  useEffect(() => {
    video.current?.play(from, to, () => end.current());
  }, [from, to]);
  return <SceneVideo ref={video} src={src} poster={poster} ui={ui} onFail={onEnd} />;
}

type Play = (from: number, to: number, onEnd?: () => void) => void;

const CAPTIONS_KEY = "sceneCaptions.v1";

/** 장면 보기: 처음엔 자막 없이. 자막을 끄면 이 편의 장면 그림, 켜면 대사(누르면 그 줄부터, 뜻이 펼쳐짐). */
function Watch({ data, at, seen, line, ui, locale, play, onScene, onEnd }: { data: EpisodeData; at: number; seen: number[]; line: number; ui: UICopy; locale: Locale; play: Play; onScene: (scene: number) => void; onEnd: () => void }) {
  const scene = data.scenes[at]!;
  const [captions, setCaptions] = useState(() => globalThis.localStorage?.getItem(CAPTIONS_KEY) === "1");
  const [open, setOpen] = useState(-1);
  const now = useRef<HTMLLIElement>(null);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  }, [onEnd]);
  useEffect(() => {
    play(scene.a, scene.b, () => end.current());
  }, [play, scene]);
  useEffect(() => {
    if (captions) now.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [captions, line]);

  return (
    <div className="flex flex-col gap-5">
      <button
        type="button"
        role="switch"
        aria-checked={captions}
        onClick={() => {
          setCaptions(!captions);
          try {
            globalThis.localStorage?.setItem(CAPTIONS_KEY, captions ? "0" : "1");
          } catch {
            // 이번에만.
          }
        }}
        className="flex min-h-10 items-center gap-3 self-start text-body text-ink"
      >
        {ui.roleplayCaptions}
        <span aria-hidden className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${captions ? "justify-end bg-platinum" : "bg-white/15"}`}>
          <span className={`h-5 w-5 rounded-full ${captions ? "bg-canvas" : "bg-white/70"}`} />
        </span>
      </button>
      {captions ? (
        <ol className="flex flex-col gap-4">
          {scene.lines.map((row, index) => (
            <li key={index} ref={index === line ? now : undefined}>
              <button
                type="button"
                dir="ltr"
                disabled={row.s === undefined}
                onClick={() => {
                  setOpen(index);
                  play(Math.max(scene.a, row.s! - 0.1), scene.b, () => end.current());
                }}
                className={`block w-full text-start transition ${index === line ? "text-ink" : "text-slate-500"}`}
              >
                <span dir="auto" className="block text-caption text-slate-500">
                  {row.w}
                </span>
                <span className="block text-title leading-relaxed">
                  <LineText pieces={piecesOf(scene, index)} />
                </span>
              </button>
              {open === index ? (
                <div className="mt-1 flex flex-col gap-1">
                  <Meaning text={row.t} locale={locale} />
                  {locale === "ko" && row.v ? (
                    <p className="flex flex-wrap gap-x-4 gap-y-1 text-note text-slate-400">
                      {row.v.map(([word, meaning]) => (
                        <span key={word}>
                          <span lang="en" className="text-slate-200">{word}</span> {meaning}
                        </span>
                      ))}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <ol className="grid grid-cols-2 gap-3">
          {data.scenes.map((_, index) => (
            <li key={index}>
              <button
                type="button"
                aria-label={String(index + 1)}
                aria-current={index === at || undefined}
                onClick={() => (index === at ? play(scene.a, scene.b, () => end.current()) : onScene(index))}
                className={`relative block w-full overflow-hidden rounded-xl ${index === at ? "ring-2 ring-platinum" : "opacity-55"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={stillOf(data.id, index)} alt="" className="aspect-[64/27] w-full object-cover" />
                {seen.includes(index) ? <SeenMark label={ui.sceneSeen} /> : null}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** 표현: 하나씩 — 그 줄을 다시 듣고, 뜻을 보고, 따라 말한다. 다른 편에도 나오면 그 장면도. */
function Expressions({ scene, ui, locale, play, onOther, onEnd }: { scene: Scene; ui: UICopy; locale: Locale; play: Play; onOther: (at: [string, number, number]) => void; onEnd: () => void }) {
  const [at, setAt] = useState(0);
  const expression = scene.x[at]!;
  const row = scene.lines[expression.l]!;
  const hear = useCallback(() => play(Math.max(0, row.s! - 0.2), row.e! + 0.3), [play, row]);
  useEffect(() => {
    hear();
  }, [hear, at]);
  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-6">
        <button type="button" onClick={hear} className="min-h-11 text-body text-slate-200">
          🔊 {ui.listen}
        </button>
        {expression.o ? (
          <button type="button" onClick={() => onOther(expression.o!)} className="min-h-11 text-body text-slate-200">
            ▶ {ui.sceneOther}
          </button>
        ) : null}
      </div>
      <SayBox key={at} pieces={piecesOf(scene, expression.l)} only={at} expressions={scene.x} line={row.t} hide={false} ui={ui} locale={locale}>
        <button type="button" onClick={() => (at + 1 < scene.x.length ? setAt(at + 1) : onEnd())} className="min-h-12 px-3 text-body font-semibold text-ink">
          {ui.scriptNext} <span aria-hidden className="inline-block rtl:rotate-180">›</span>
        </button>
      </SayBox>
    </div>
  );
}

const pick = (scene: Scene, turn: Turn): { text: string; pieces: Piece[] } => ({
  text: scene.lines.slice(turn.from, turn.to + 1).map((row) => row.t).join(" "),
  pieces: scene.lines.slice(turn.from, turn.to + 1).flatMap((_, index) => [...(index ? [{ text: " ", x: null }] : []), ...piecesOf(scene, turn.from + index)]),
});

/** 방금 오간 말 — 마지막 세 줄. 무엇에 답하는 차례인지 보이게. */
function Heard({ scene, to }: { scene: Scene; to: number }) {
  return (
    <ol className="flex flex-col gap-3">
      {scene.lines.slice(Math.max(0, to - 2), to + 1).map((row, index) => (
        <li key={`${to}-${index}`} dir="ltr">
          <span dir="auto" className="block text-caption text-slate-500">{row.w}</span>
          <span dir="ltr" lang="en" className="block text-body text-slate-400">{row.t}</span>
        </li>
      ))}
    </ol>
  );
}

/** 역할 맡기: 고른 사람의 차례마다 영상이 멈추고 내가 말한다. 배운 표현은 빈칸. 말한 뒤 원래 목소리로 이어 간다. */
function Role({ data, at, line, roles, ui, locale, play, last, onEnd }: { data: EpisodeData; at: number; line: number; roles: string[]; ui: UICopy; locale: Locale; play: Play; last: boolean; onEnd: () => void }) {
  const scene = data.scenes[at]!;
  const [who, setWho] = useState<string | null>(null);
  /** 지금 내 차례(-1 = 영상이 도는 중), 끝나면 "done". */
  const [mine, setMine] = useState<number | "done">(-1);
  const turns = who ? turnsOf(scene, who) : [];
  const run = (name: string, from: number, next: number) => {
    const turn = turnsOf(scene, name)[next];
    setMine(-1);
    if (turn && turn.s - 0.05 <= from + 0.1) {
      setMine(next);
      return;
    }
    play(from, turn ? turn.s - 0.05 : scene.b, () => setMine(turn ? next : "done"));
  };

  if (!who) {
    return (
      <div className="flex flex-col">
        <p className="pb-3 text-title font-semibold text-ink">{ui.scenePickRole}</p>
        {roles.map((name) => (
          <button
            key={name}
            type="button"
            data-role={name}
            onClick={() => {
              setWho(name);
              run(name, scene.a, 0);
            }}
            className="flex flex-col gap-1 border-t border-line py-4 text-start"
          >
            <span className="text-heading font-semibold text-ink" dir="auto">{name}</span>
            <span className="text-body text-slate-400" dir="ltr" lang="en">“{scene.lines.find((row) => row.w === name)!.t}”</span>
          </button>
        ))}
      </div>
    );
  }
  if (mine === "done") {
    return (
      <button type="button" onClick={onEnd} data-next-scene className="flex flex-col gap-3 text-start">
        {last ? null : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={stillOf(data.id, at + 1)} alt="" className="aspect-[64/27] w-full rounded-xl object-cover" />
        )}
        <span className="text-title font-semibold text-ink">
          {last ? ui.sceneNextStory : ui.sceneNext} <span aria-hidden className="inline-block rtl:rotate-180">›</span>
        </span>
      </button>
    );
  }
  if (mine === -1) return <Heard scene={scene} to={line} />;
  const turn = turns[mine]!;
  const { text, pieces } = pick(scene, turn);
  const note = (x: number) => addAgain({ ep: data.id, scene: at, x });
  return (
    <div className="flex flex-col gap-3">
      <Heard scene={scene} to={turn.from - 1} />
      <p className="mt-2 text-caption text-warn" dir="ltr">{who}</p>
      <SayBox
        key={mine}
        pieces={pieces}
        expressions={scene.x}
        line={text}
        hide
        ui={ui}
        locale={locale}
        onReveal={() => pieces.forEach((piece) => piece.x !== null && note(piece.x))}
        onSaid={(heard) => pieces.forEach((piece) => piece.x !== null && missedIn(piece.text, heard) && note(piece.x))}
      >
        <button
          type="button"
          aria-label={ui.scriptNext}
          onClick={() => {
            const next = turns[mine + 1];
            setMine(-1);
            play(turn.s, next ? next.s - 0.05 : scene.b, () => setMine(next ? mine + 1 : "done"));
          }}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-line text-title text-ink"
        >
          <span aria-hidden className="ps-0.5">▶</span>
        </button>
      </SayBox>
    </div>
  );
}

/** 다시 볼 표현: 역할에서 막힌 말만. 그 장면이 멈추고 빈칸을 말한다 — 말하면 목록에서 빠진다. */
export function AgainPlayer({ rows, ui, locale, onClose }: { rows: Again[]; ui: UICopy; locale: Locale; onClose: () => void }) {
  const [at, setAt] = useState(0);
  const row = rows[at]!;
  const [data, setData] = useState<EpisodeData | null>(null);
  const video = useRef<SceneVideoHandle>(null);
  const step = useCallback(() => (at + 1 < rows.length ? setAt(at + 1) : onClose()), [at, rows.length, onClose]);
  const skip = useRef(step);
  useEffect(() => {
    skip.current = step;
  }, [step]);
  useEffect(() => {
    let live = true;
    loadEpisode(row.ep).then(
      (got) => {
        if (!live) return;
        // 자료를 다시 자르며 없어진 표현은 목록에서 뺀다.
        if (got.scenes[row.scene]?.x[row.x]) setData(got);
        else {
          dropAgain(row);
          skip.current();
        }
      },
      () => live && skip.current(),
    );
    return () => {
      live = false;
    };
  }, [row]);
  const loaded = data?.id === row.ep ? data : null;
  const scene = loaded?.scenes[row.scene];
  const expression = scene?.x[row.x];
  const line = expression ? scene!.lines[expression.l]! : null;
  /** 앞 줄부터 그 말 바로 전까지 — 어떤 자리에서 하는 말인지 보고 떠올린다. */
  useEffect(() => {
    if (!scene || !line || !expression) return;
    const before = scene.lines[expression.l - 1];
    const from = before?.s ?? Math.max(scene.a, line.s! - 2.5);
    if (line.s! - from > 0.4) video.current?.play(from, line.s! - 0.05);
  }, [scene, line, expression]);

  return (
    <FullScreenLayer>
      <header className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label={ui.guideClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-title text-slate-400">
          ✕
        </button>
        <h2 className="min-w-0 flex-1 truncate text-body font-semibold text-ink">{ui.sceneAgain}</h2>
      </header>
      {loaded && scene && line && expression ? (
        <>
          <div className="mx-auto w-full max-w-3xl shrink-0">
            <SceneVideo key={loaded.id} ref={video} src={loaded.video} poster={stillOf(row.ep, row.scene)} ui={ui} />
          </div>
          <div className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-5 py-6">
            <SayBox
              key={at}
              pieces={piecesOf(scene, expression.l)}
              only={row.x}
              expressions={scene.x}
              line={line.t}
              hide
              ui={ui}
              locale={locale}
              onReveal={() => video.current?.play(line.s!, line.e! + 0.2)}
              onSaid={(heard) => {
                if (!missedIn(line.t.slice(expression.a, expression.b), heard)) dropAgain(row);
                video.current?.play(line.s!, line.e! + 0.2);
              }}
            >
              <button type="button" onClick={step} className="min-h-12 px-3 text-body font-semibold text-ink">
                {ui.scriptNext} <span aria-hidden className="inline-block rtl:rotate-180">›</span>
              </button>
            </SayBox>
          </div>
        </>
      ) : null}
    </FullScreenLayer>
  );
}
