"use client";

import { useEffect, useRef, useState } from "react";
import { ACT_BUTTON, GoRow, LineIcon } from "@/components/Controls";
import { ChoiceQuestion } from "@/components/exam/SetQuestion";
import { ExamLayer } from "@/components/exam/TypeMap";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { PracticeBanner } from "@/components/PracticeBanner";
import { DictionarySheet } from "@/components/studyMap/Dictionary";
import { maybeShowInterstitial } from "@/lib/ads";
import type { Choice, ItemExam } from "@/lib/exam/items";
import type { ExamScreen } from "@/lib/exam/kit";
import { nextWord, noteWord, readWordStates, wordItem, type GoalWord } from "@/lib/exam/words";
import { stopTts } from "@/lib/ttsPlayer";
import { BANK_CHUNK } from "@/lib/curriculum/vocabBank";
import { fetchWordChunk } from "@/lib/curriculum/useWordBank";

/** 한 판 열 단어. */
const ROUND = 10;
/** 앱 언어 뜻을 기다리는 시간 — 넘으면 뜻 없이 낸다. */
const WAIT = 6000;
const AHEAD = 6;
/** 단어가 든 사전 묶음(앱 언어 뜻) — 받는 중인 묶음을 또 부르지 않는다. */
const loading = new Map<string, ReturnType<typeof fetchWordChunk>>();
function chunkFor(word: GoalWord, locale: string) {
  const chunk = Math.floor(word.rank / BANK_CHUNK);
  const key = `${locale}.${chunk}`;
  const made = loading.get(key) ?? fetchWordChunk("en", locale, chunk).finally(() => loading.delete(key));
  loading.set(key, made);
  return made;
}
type Ask = { word: GoalWord; item: Choice; /** 빈칸 문장의 뜻 — 답하기 전에도 보인다. */ cue: string };

/** 빈칸 문장의 뜻과 단어 뜻을 앱 언어로. 한국어는 앱 안의 사전, 그 밖은 서버가 만들어 둔 사전 카드. 못 받으면 뜻 없이. */
async function askOf(words: readonly GoalWord[], word: GoalWord, item: Choice, locale: string): Promise<Ask> {
  if (locale === "ko") return { word, item: noted(words, item, (w) => words.find((one) => one.w === w)?.gloss), cue: item.ko ?? "" };
  const got = chunkFor(word, locale);
  const { cards, dict } = await Promise.race([got, new Promise<Awaited<typeof got>>((done) => setTimeout(() => done({ cards: [], dict: {} }), WAIT))]);
  const text = item.text.replace("____", word.lines.find((line) => item.text.split("____").every((part) => line.text.includes(part)))?.piece ?? word.w);
  const gloss = cards.find((one) => one.w === word.w)?.gloss;
  // 옮기지 못한 영어 문장이 그대로 오면 답이 보인다 — 영어 화면도 문장 대신 단어 뜻.
  const line = locale === "en" ? undefined : dict[word.w]?.find((one) => one.text === text)?.gloss;
  const safe = (value?: string) => (value && !value.toLowerCase().includes(word.w.toLowerCase()) ? value : undefined);
  return { word, item: noted(words, item, (w) => (w === word.w ? gloss : undefined)), cue: safe(line) ?? safe(gloss) ?? "" };
}

/** 뜻이 있는 보기마다 📕 — 답한 뒤 그 단어의 사전 카드로. */
const noted = (words: readonly GoalWord[], item: Choice, meaning: (word: string) => string | undefined): Choice => ({
  ...item,
  notes: item.options.flatMap((option, o) => {
    const w = words.find((one) => one.w.toLowerCase() === option.toLowerCase())?.w;
    const name = w && meaning(w);
    return w && name ? [{ o, key: `w|${w}`, ko: name, en: name }] : [];
  }),
});

/** 목표 범위의 단어 — 예문의 빈칸에 들어갈 단어 고르기(lib/exam/words.ts). */
export function WordPractice({ exam, words, title, ui, locale, onClose }: ExamScreen & { exam: ItemExam; words: readonly GoalWord[]; title: string }) {
  const [serial, setSerial] = useState(0);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [done, setDone] = useState<{ w: string; right: boolean }[]>([]);
  const [ended, setEnded] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => () => stopTts(), []);
  useEffect(() => {
    let gone = false;
    const states = readWordStates(exam);
    const word = nextWord(words, states);
    if (!word) {
      void Promise.resolve().then(() => !gone && setEnded(true));
      return () => {
        gone = true;
      };
    }
    // 앱 언어 뜻은 처음이면 서버가 만드는 데 오래 걸려, 다음 단어들 것을 미리 받는다.
    if (locale !== "ko") for (const one of words.filter((one) => !states[one.w]).slice(0, AHEAD)) void chunkFor(one, locale);
    void askOf(words, word, wordItem(words, word, states[word.w]), locale).then((one) => {
      if (gone) return;
      setAsk(one);
      top.current?.scrollIntoView({ block: "start" });
    });
    return () => {
      gone = true;
    };
  }, [exam, words, locale, serial]);
  const close = () => {
    if (ended) void maybeShowInterstitial("quizEnd");
    onClose();
  };
  const askNext = () => {
    setPicked(null);
    setAsk(null);
    setSerial((n) => n + 1);
  };
  const next = () => {
    stopTts();
    if (done.length >= ROUND) return setEnded(true);
    askNext();
  };
  /** 끝 화면 — 단어마다 한 줄, 한 번이라도 틀렸으면 틀린 것으로 위에. */
  const wrong = new Set(done.filter((one) => !one.right).map((one) => one.w));
  const results = [...wrong, ...new Set(done.map((one) => one.w).filter((w) => !wrong.has(w)))].map((w) => ({ w, right: !wrong.has(w) }));
  return (
    <ExamLayer title={title} close={ui.billingClose} onClose={close}>
      <div ref={top} className="-mt-4 scroll-mt-4" aria-hidden />
      {ended ? (
        <div data-exam-end className="flex flex-col gap-5">
          <div>
            {results.map((one) => (
              <GoRow
                key={one.w}
                data-exam-word-done={one.w}
                label={
                  <span className="flex items-center gap-3">
                    <span role="img" aria-label={one.right ? ui.quizRight : ui.quizWrong} className={one.right ? "text-good" : "text-bad"}><LineIcon name={one.right ? "check" : "close"} className="size-5" /></span>
                    <span lang="en" dir="ltr">{one.w}</span>
                  </span>
                }
                onClick={() => setOpen(one.w)}
              />
            ))}
          </div>
          {nextWord(words, readWordStates(exam)) ? (
            <button type="button" data-exam-continue className={ACT_BUTTON} onClick={() => { setDone([]); setEnded(false); askNext(); }}>{ui.mapContinue}</button>
          ) : (
            <p className="text-center text-note text-slate-400">{ui.examGoalRest}</p>
          )}
          {/* 한 판 푼 끝 화면, 버튼 아래 네이티브 하나. */}
          <NativeAdSlot feedId="results" slotKey="exam-end" spaced />
        </div>
      ) : ask ? (
        <section key={serial} data-exam-word={ask.word.w} className="flex flex-col gap-4">
          {ask.cue ? <p data-exam-cue dir="auto" className="text-chat text-slate-300">{ask.cue}</p> : null}
          <ChoiceQuestion
            item={{ ...ask.item, ko: undefined }}
            set={null}
            blank={1}
            ui={ui}
            locale={locale}
            last
            picked={picked}
            onPick={(at) => {
              const right = at === ask.item.answer;
              setPicked(at);
              noteWord(exam, ask.word.w, right);
              setDone((now) => [...now, { w: ask.word.w, right }]);
            }}
          />
          {picked !== null ? (
            <div className="flex flex-col gap-3">
              <span role="status" className={`text-note font-semibold ${picked === ask.item.answer ? "text-good" : "text-bad"}`}>{picked === ask.item.answer ? `✓ ${ui.quizRight}` : ui.quizWrong}</span>
              <button type="button" data-exam-go onClick={next} className={ACT_BUTTON}>{ui.scriptNext}</button>
            </div>
          ) : null}
        </section>
      ) : null}
      {!ended ? <PracticeBanner questionKey={String(serial)} /> : null}
      {open ? <DictionarySheet ui={ui} language="en" locale={locale} word={open} title={ui.dictionaryTitle} above onClose={() => setOpen(null)} /> : null}
    </ExamLayer>
  );
}
