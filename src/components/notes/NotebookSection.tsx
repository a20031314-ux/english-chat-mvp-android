"use client";

import { guideOpen } from "@/lib/guideOpen";
import { useVideoOpen } from "@/lib/videoOpen";
import { useEffect, useState } from "react";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { BankFlip } from "@/components/studyMap/BankFlip";
import { BankToneProvider } from "@/components/studyMap/bankTone";
import { LanguageBank } from "@/components/studyMap/LanguageBank";
import { Logbank, TodayTimeline } from "@/components/studyMap/Logbank";
import { Quizbank } from "@/components/studyMap/Quizbank";
import { QuizEnd } from "@/components/studyMap/QuizEnd";
import { LettersBank, LettersRow } from "@/components/studyMap/ScriptPractice";
import { TodayCards } from "@/components/studyMap/TodayCards";
import { maybeShowInterstitial } from "@/lib/ads";
import { apiUrl } from "@/lib/apiBase";
import { onAppIntent, sendAppIntent } from "@/lib/appIntents";
import { entitlementHeaders } from "@/lib/billing/billingService";
import { useIdentity } from "@/lib/billing/useIdentity";
import type { UICopy } from "@/lib/copy";
import type { ReviewMap } from "@/lib/curriculum/dailyPlan";
import type { RedoItem } from "@/lib/curriculum/frameRedo";
import { needsLetters } from "@/lib/curriculum/letterLangs";
import { LETTERS_OPEN_EVENT, peekLettersOpen } from "@/lib/curriculum/lettersOpen";
import { peekQuizFocus, QUIZ_FOCUS_EVENT } from "@/lib/curriculum/quizFocus";
import { TODAY_GOAL } from "@/lib/curriculum/todayCards";
import { useAnsweredToday } from "@/lib/curriculum/useAnsweredToday";
import { useHomeFlipWords } from "@/lib/curriculum/useHomeFlipWords";
import { useItemStats } from "@/lib/curriculum/useItemStats";
import { useScriptPack } from "@/lib/curriculum/useScriptPack";
import type { CustomNode, FixCard } from "@/lib/notes/notebook";
import type { LogItem, StageParts } from "@/lib/notes/stageParts";
import { noteSpot, takeSpotPart } from "@/lib/resumeSpot";
import { loadVideoStudySessions, type VideoStudySession } from "@/lib/videoStudySessions";

/**
 * 홈(view="home")과 기록(view="log")의 본문 — 둘 다 /api/notebook(단계·문법 이름·고친 줄·기록)을 재료로 쓴다.
 * 홈 = 퀴즈 시작 칸 · 오늘의 학습 · 이어 보기 · 광고 하나. 퀴즈는 전체 화면(QuizLayer).
 * 기록 = [배운 것 | 단어 사전] + 끝에 광고 하나.
 */

type NodeView = { id: string; chapter: string; stage?: number; index?: number; name: string };
type Book = {
  stage: number;
  nodes: NodeView[];
  custom: CustomNode[];
  renames: Record<string, string>;
  cards: FixCard[];
  stages: { order: number; title: string }[];
  parts?: StageParts[];
  logItems?: LogItem[];
  redo?: RedoItem[];
  review?: ReviewMap;
};
const NO_REVIEW: ReviewMap = {};

/** 머리 ?가 여는 사용법 칸(lib/guide/slides.ts my 장의 covers). */
type HelpSection = "my.start" | "my.lang" | "my.growth";

export type StudyView = "home" | "log";

export function NotebookSection({ ui, locale, language, isPremium, view }: { ui: UICopy; locale: string; language: string; isPremium: boolean; view: StudyView }) {
  // 앱에 없는 학습 언어의 문장구조·대본 자료는 서버에서(퀴즈 재료).
  useScriptPack(language);
  useItemStats(language);
  const [book, setBook] = useState<Book | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const identity = useIdentity();
  useEffect(() => {
    if (!identity) return;
    let cancelled = false;
    fetch(apiUrl(`/api/notebook?lang=${encodeURIComponent(language)}&ui=${encodeURIComponent(locale)}&scripts=1&logDays=366`), {
      headers: entitlementHeaders(isPremium),
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: Book | null) => {
        if (cancelled) return;
        if (!body?.nodes || !body.stages?.length) return setFailed(true);
        setFailed(false);
        setBook({ ...body, stages: body.stages, custom: body.custom ?? [], renames: body.renames ?? {}, cards: body.cards ?? [] });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [language, locale, isPremium, identity, tries]);

  if (!book)
    return failed ? (
      <LoadAgain
        ui={ui}
        onAgain={() => {
          setFailed(false);
          setTries((n) => n + 1);
        }}
      />
    ) : (
      <p className="text-note text-slate-400">{ui.loading}</p>
    );
  const nameOf = (id: string) => book.custom.find((node) => node.id === id)?.name ?? book.renames[id] ?? book.nodes.find((node) => node.id === id)?.name ?? "";
  const grammarName = (stage: number, index: number) => {
    const node = book.nodes.find((one) => one.chapter === "grammar" && one.stage === stage && one.index === index);
    return node ? nameOf(node.id) : "";
  };
  const shared = { ui, locale, language, book, grammarName };
  return view === "home" ? <HomeBody {...shared} /> : <LogBody {...shared} nameOf={nameOf} isPremium={isPremium} />;
}

/** 서버에서 기록을 못 읽었을 때 — 빈 화면 대신. */
export function LoadAgain({ ui, onAgain }: { ui: UICopy; onAgain: () => void }) {
  return (
    <div data-load-again className="flex flex-col items-start gap-3">
      <p className="text-note text-slate-300">{ui.mapFailed}</p>
      <button type="button" onClick={onAgain} className="min-h-11 rounded-full bg-platinum px-5 text-note font-semibold text-canvas">
        {ui.opicRetry}
      </button>
    </div>
  );
}

type BodyProps = { ui: UICopy; locale: string; language: string; book: Book; grammarName: (stage: number, index: number) => string };

/** 사용법 My 장의 그 칸을 여는 ?. */
function HelpButton({ ui, title, section }: { ui: UICopy; title: string; section: HelpSection }) {
  if (!guideOpen()) return null;
  return (
    <button
      type="button"
      data-bank-help={section}
      onClick={() => sendAppIntent("openGuide", { chapter: "my", section })}
      aria-label={`${title} · ${ui.guideOpen}`}
      title={ui.guideOpen}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-note text-slate-400 hover:bg-white/10 hover:text-ink"
    >
      ?
    </button>
  );
}

// ─── 홈 ──────────────────────────────────────────────────────────────────────

function HomeBody({ ui, locale, language, book, grammarName }: BodyProps) {
  // 문제 재료(대본 틀)가 있는 언어만 퀴즈가 있다.
  const canQuiz = Boolean(book.parts?.some((row) => row.scripts));
  const [quiz, setQuiz] = useState(() => peekQuizFocus(language));
  const [flip, setFlip] = useState(false);
  const answered = useAnsweredToday(language);
  const flipWords = useHomeFlipWords(language, book.stage);
  // 다른 화면이 맡긴 열쇠(curriculum/quizFocus.ts)로 퀴즈 열기.
  useEffect(() => {
    const open = () => setQuiz(true);
    window.addEventListener(QUIZ_FOCUS_EVENT, open);
    return () => window.removeEventListener(QUIZ_FOCUS_EVENT, open);
  }, []);
  // 1시간 안에 다시 켜면 풀던 퀴즈로(lib/resumeSpot.ts).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 다시 켤 때 한 번(takeSpotPart)
    if (takeSpotPart("my")?.bank === "quiz") setQuiz(true);
  }, []);
  useEffect(() => {
    noteSpot({ my: { bank: quiz && canQuiz ? "quiz" : "home" } });
  }, [quiz, canQuiz]);
  return (
    <div data-home className="flex flex-col gap-6">
      {canQuiz ? (
        <button
          type="button"
          data-home-quiz
          onClick={() => setQuiz(true)}
          className="flex w-full flex-col gap-4 rounded-2xl border border-good/40 bg-good/[0.04] p-4 text-start hover:bg-good/10"
        >
          <span className="flex w-full items-baseline justify-between gap-3">
            <span className="truncate text-title font-semibold text-ink">{ui.quizTag}</span>
            <span data-today-goal aria-label={ui.notebookToday} className={`shrink-0 text-title tabular-nums ${answered >= TODAY_GOAL ? "text-good" : "text-slate-300"}`}>{`${Math.min(answered, TODAY_GOAL)}/${TODAY_GOAL}`}</span>
          </span>
          <span className="flex min-h-11 w-full items-center justify-center rounded-xl bg-platinum px-4 text-note font-semibold text-canvas">{answered ? ui.mapContinue : ui.fcStart}</span>
        </button>
      ) : null}
      <TodayCards ui={ui} language={language} locale={locale} onFlip={flipWords.length ? () => setFlip(true) : undefined} />
      <WatchNext ui={ui} language={language} />
      {/* 홈 맨 아래 네이티브 하나. */}
      <NativeAdSlot feedId="home" slotKey="home-end" spaced />
      {flip ? <BankFlip ui={ui} language={language} locale={locale} words={flipWords} onClose={() => setFlip(false)} /> : null}
      {quiz && canQuiz ? <QuizLayer ui={ui} locale={locale} language={language} book={book} grammarName={grammarName} onClose={() => setQuiz(false)} /> : null}
    </div>
  );
}

/** 이어 보기 — 이 학습 언어로 마지막에 본 영상(이 폰). 누르면 영상 탭에서 연다. */
function WatchNext({ ui, language }: { ui: UICopy; language: string }) {
  const open = useVideoOpen();
  const [last, setLast] = useState<VideoStudySession | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 이 폰 저장을 처음 한 번 읽음
    setLast(loadVideoStudySessions().filter((one) => one.languageCode === language).sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null);
  }, [language]);
  if (!last || !open) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-note font-semibold text-ink">{ui.homeWatchNext}</h3>
      <button
        type="button"
        data-home-video
        onClick={() => {
          sendAppIntent("openTab", { tab: "video" });
          sendAppIntent("openVideo", { url: last.videoUrl });
        }}
        className="flex min-h-14 w-full items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5 text-start hover:bg-white/10"
      >
        <span aria-hidden className="flex w-6 shrink-0 justify-center text-title">▶</span>
        <span dir="auto" className="min-w-0 flex-1 truncate text-chat font-semibold text-ink">{last.title || ui.homeTabVideo}</span>
        <span aria-hidden className="shrink-0 text-title text-slate-400 rtl:rotate-180">›</span>
      </button>
    </section>
  );
}

/** 퀴즈 전체 화면. 전면 광고는 10문제를 다 풀고 나온 끝 화면을 닫을 때만 — 문제를 풀다 닫으면 없음. */
function QuizLayer({ ui, locale, language, book, grammarName, onClose }: BodyProps & { onClose: () => void }) {
  const [ended, setEnded] = useState(false);
  const close = () => {
    if (ended) void maybeShowInterstitial("quizEnd");
    onClose();
  };
  return (
    <FullScreenLayer>
      <header className="flex shrink-0 items-center gap-1 border-b border-line px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <h2 className="min-w-0 flex-1 truncate text-title font-semibold text-ink">{ui.quizTag}</h2>
        <HelpButton ui={ui} title={ui.quizTag} section="my.start" />
        <button type="button" data-quiz-close aria-label={ui.billingClose} title={ui.billingClose} onClick={close} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-note text-slate-400 hover:bg-white/10 hover:text-ink">
          ✕
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div data-my-layer="keep" className="mx-auto max-w-2xl px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
          <BankToneProvider tone="keep">
            <Quizbank
              ui={ui}
              locale={locale}
              language={language}
              stage={book.stage}
              review={book.review ?? NO_REVIEW}
              redo={(book.redo ?? []).map((item) => ({ frame: item.frame, card: { wrong: item.card.wrong, right: item.card.right, note: item.card.note } }))}
              cards={book.cards}
              renderEnd={(end) => <QuizEnd ui={ui} locale={locale} language={language} end={end} grammarName={grammarName} onShown={setEnded} onClose={close} />}
            />
          </BankToneProvider>
        </div>
      </div>
    </FullScreenLayer>
  );
}

// ─── 기록 ─────────────────────────────────────────────────────────────────────

type LogView = "log" | "lang";

function LogBody({ ui, locale, language, book, grammarName, nameOf, isPremium }: BodyProps & { nameOf: (id: string) => string; isPremium: boolean }) {
  const [view, setView] = useState<LogView>(() => (peekLettersOpen(language) ? "lang" : "log"));
  // 글자·소리 칸(사전 안)을 여는 신호 — 홈 오늘의 학습·통화 숙제. 옛 단어장 링크는 사전으로.
  useEffect(() => {
    const dictionary = () => setView("lang");
    window.addEventListener(LETTERS_OPEN_EVENT, dictionary);
    const off = onAppIntent("openNotes", dictionary);
    return () => {
      window.removeEventListener(LETTERS_OPEN_EVENT, dictionary);
      off();
    };
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 다시 켤 때 한 번(takeSpotPart)
    if (takeSpotPart("my")?.bank === "lang") setView("lang");
  }, []);
  useEffect(() => {
    noteSpot({ my: { bank: view } });
  }, [view]);
  const tabs: { id: LogView; title: string }[] = [
    { id: "log", title: ui.itemsLearned },
    { id: "lang", title: ui.dictionaryTitle },
  ];
  const title = tabs.find((one) => one.id === view)?.title ?? "";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <div role="tablist" className="flex min-w-0 flex-1 gap-2">
          {tabs.map((one) => (
            <button
              key={one.id}
              type="button"
              role="tab"
              data-log-view={one.id}
              aria-selected={view === one.id}
              onClick={() => setView(one.id)}
              className={`min-h-11 min-w-0 truncate rounded-full border px-4 text-note font-semibold ${view === one.id ? "border-transparent bg-platinum text-canvas" : "border-line text-slate-400 hover:bg-white/5"}`}
            >
              {one.title}
            </button>
          ))}
        </div>
        <HelpButton ui={ui} title={title} section={view === "log" ? "my.growth" : "my.lang"} />
      </div>
      <div key={view} data-my-layer={view} className="flex flex-col gap-4">
        <BankToneProvider tone={view === "lang" ? "stage" : "log"}>
          {view === "log" ? (
            <>
              <TodayTimeline ui={ui} language={language} locale={locale} title={ui.logStudyTime} grammarName={grammarName} />
              <Logbank ui={ui} locale={locale} language={language} items={book.logItems ?? []} nodeName={nameOf} grammarName={grammarName} />
            </>
          ) : (
            <LanguageBank
              ui={ui}
              language={language}
              locale={locale}
              stage={book.stage}
              letters={
                needsLetters(language)
                  ? {
                      row: (open) => <LettersRow ui={ui} targetLanguage={language} locale={locale} isPremium={isPremium} onOpen={open} />,
                      body: <LettersBank ui={ui} targetLanguage={language} locale={locale} isPremium={isPremium} />,
                    }
                  : undefined
              }
            />
          )}
        </BankToneProvider>
        {/* 기록 끝(배운 것·단어 사전 어느 쪽이든) 네이티브 하나. */}
        <NativeAdSlot feedId="log" slotKey={`log-end-${view}`} spaced />
      </div>
    </div>
  );
}
