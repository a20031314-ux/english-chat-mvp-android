"use client";

import { QUIZ_FOCUS_EVENT, takeQuizFocus } from "@/lib/curriculum/quizFocus";
import { checkStates, dayOfSeconds } from "@/lib/curriculum/checkState";
import { axisOf, climbCleared, nextRound, noteRoundUsed, readRound, saveRound, DONE, gaugeWordScale, gaugeStage, readReach, recentRuns, saveReach, stepReach, rightToday, kindCounts, kindOf, kindShares, missRates, paraDue, readGauge, readLadder, readPara, rungOf, saveGauge, saveLadder, savePara, stepLadder, stepPara, type Gauge } from "@/lib/curriculum/ladder";
import { measured } from "@/lib/curriculum/firstCheck";
import { gaugeField, noteStat, RANDOM_SHARE, statField } from "@/lib/curriculum/quizStats";
import { expressionAsk, grammarAsk, paragraphQuestion } from "@/lib/curriculum/ladderQuiz";
import { loadParas, loadSpots, parasAt, spotsFor } from "@/lib/curriculum/spotLoad";
import type { PreparedItem } from "@/lib/curriculum/preparedQuiz";
import { answeredToday, reviewKeys as ledgerReview, TODAY_GOAL } from "@/lib/curriculum/todayCards";
import { LEDGER_EVENT, noteLedger, readLedger } from "@/lib/curriculum/logLedger";
import { TodayCards } from "@/components/studyMap/TodayCards";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePremium } from "@/contexts/PremiumContext";
import { apiUrl } from "@/lib/apiBase";
import { entitlementHeaders } from "@/lib/billing/billingService";
import type { UICopy } from "@/lib/copy";
import type { ReviewMap } from "@/lib/curriculum/dailyPlan";
import { askedTexts, bundleQuiz, cardQuiz, nextPictureQuiz, noteAsked, registerQuizSources, upcomingPictureKeys, type QuizCard, type QuizQuestion } from "@/lib/curriculum/quiz";
import { announceKnown, useCheckups } from "@/lib/curriculum/useCheckups";
import { confirmDue, knownState } from "@/lib/curriculum/known";
import { useWordBank } from "@/lib/curriculum/useWordBank";
import { useExpressionCards } from "@/lib/curriculum/useExpressionCards";
import { nextExpressions } from "@/lib/curriculum/expressionDeck";
import { grownChoices, grownVariants, pickPrepared, turnFresh, withGrown } from "@/lib/curriculum/preparedQuiz";
import { knownSlotWeight } from "@/lib/curriculum/languagePairs";
import { learnerLanguages } from "@/lib/curriculum/learnerLanguages";
import { readCachedAccount } from "@/lib/account/session";
import { factsOf } from "@/lib/account/profileFacts";
import { usePrepared } from "@/lib/curriculum/preparedLoad";
import { peekBank, stageCuts, wordKey } from "@/lib/curriculum/vocabBank";
import { levelOf, noteLevelBatch, pickLevelWords, presumedWords, tooEarly } from "@/lib/curriculum/vocabLevel";
import { gapSources, gapsFromCards, mergeGaps, readLocalGaps } from "@/lib/curriculum/gaps";
import { InlineQuiz, type QuizBatch } from "@/components/studyMap/InlineQuiz";
import { useStageGlosses } from "@/lib/curriculum/useStageGlosses";
import { recordQuiz, type QuizLog } from "@/lib/curriculum/nextStudy";
import { commonWords, hitsIn, readTalks, shareable, talkShareOn } from "@/lib/curriculum/talkQuiz";
import { noteFill, readFillMemo, talkFills } from "@/lib/curriculum/talkFill";
import { QUIZ_LOG_EVENT, readQuizLog, saveQuizLog } from "@/lib/curriculum/quizLogStore";
import { growBank, grownItems, offerBank } from "@/lib/curriculum/qbank";
import { noteQuizDay } from "@/lib/curriculum/quizDays";
import { emptyCircle, growCircle, noteAnswer, trimCircle, type Circle } from "@/lib/curriculum/circle";
import { loadVocabulary } from "@/lib/vocabulary";
import { useVocabPreviewOptional } from "@/contexts/VocabPreviewContext";

/**
 * Quizbank — 한 흐름 퀴즈(설계 hub/app/QUIZ.md §3): Logbank 오늘 카드가 맡긴 열쇠 →
 * 다시 볼 것(장부 todayCards.ts reviewKeys)과 새 묶음(낱말 수준 어림 vocabLevel + 표현 카드 + 넣어 둔 문법·표현 문제) 번갈아.
 * 낱말은 예문 속 뜻만(고르기·스스로 체크), 문법·표현은 사다리(ladder.ts — 고르기 → 빈칸 쓰기 → 틀린 곳 → 문장 만들기), 결과는 사건 장부(logLedger)·quizDays·서버 익힘(/api/curriculum/scripts check).
 * 칸 몸통(keep)과 칸 밖에 떠야 하는 것(overlays)을 children으로 넘긴다 — 칸을 그리는 쪽은 notes/NotebookSection.
 */

const REVIEW_EVENT = "lb-review";

/** 오늘 퀴즈로 답한 서로 다른 열쇠 수. 자정을 넘기면 그 시각의 오늘로 다시 센다. */
function useAnsweredToday(language: string): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = (event: Event) => {
      const detail = (event as CustomEvent<{ language?: string }>).detail;
      if (!detail?.language || detail.language === language) setTick((n) => n + 1);
    };
    window.addEventListener(LEDGER_EVENT, on);
    return () => window.removeEventListener(LEDGER_EVENT, on);
  }, [language]);
  return useMemo(() => {
    void tick;
    const today = dayOfSeconds(Math.floor(Date.now() / 1000));
    return answeredToday(readLedger(language), today, (t) => dayOfSeconds(t));
  }, [language, tick]);
}

function localDay(now = new Date()): string {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

/** 서버가 다시 볼 것을 바꾸면 알린다(같은 언어의 Quizbank가 다시 읽음). */
function announceReview(language: string, review: ReviewMap) {
  window.dispatchEvent(new CustomEvent(REVIEW_EVENT, { detail: { language, review } }));
}

/** 넣어 둔 문제 중 맞혀서 쉬는 열쇠(장부에 ok — 맞힌 것은 새 묶음에 다시 안 냄, [다시]·틀림은 다시 볼 것이 냄). */
function preparedRest(language: string, prepared: readonly { key: string }[] | null): string[] {
  if (!prepared?.length) return [];
  // 사다리 끝(4칸 문장 만들기까지 맞힘)은 새 묶음에서 쉬고(퀴즈 다시 짜기 4단계, ladder.ts),
  // 오늘 맞힌 칸(퀴즈·첫 측정)도 오늘은 다시 안 낸다 — 맞힌 것이 같은 날 또 나옴(체감 점검 2026-11-12 easy-repeat).
  const ladder = readLadder(language);
  const today = rightToday(readLedger(language), Math.floor(Date.now() / 1000));
  return prepared.map((item) => item.key).filter((key) => rungOf(ladder, key) >= DONE || today.has(key));
}

export function Quizbank({
  ui,
  locale,
  language,
  stage,
  review: initialReview,
  redo = [],
  cards = [],
  children,
}: {
  ui: UICopy;
  locale: string;
  language: string;
  stage: number;
  review: ReviewMap;
  /** 튜터가 고친 줄(노트 카드) — 새로 들어간 말이 "막혔던 말"(curriculum/gaps.ts), 다시 볼 것의 틀린 곳 고치기 재료. */
  cards?: readonly { wrong: string; right: string; note: string; at: number; kind?: string }[];
  /** 튜터가 같은 틀을 두 번 고친 것(/api/notebook redo). */
  redo?: readonly { frame: string; card: QuizCard }[];
  children: (parts: { keep: { summary: ReactNode; body: ReactNode }; review: { summary: ReactNode; body: ReactNode }; overlays: ReactNode }) => ReactNode;
}) {
  // 문장구조·대본 이름은 앱 언어로(서버가 옮김) — 퀴즈 뜻 줄이 쓴다.
  useStageGlosses(language, stage, locale);
  const { isPremium } = usePremium();
  const [review, setReview] = useState<ReviewMap>(initialReview);
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);
  const day = now ? localDay(new Date(now)) : "";
  const [log, setLog] = useState<QuizLog>({});
  const [round, setRound] = useState(0);
  // 게이지(6단계, ladder.ts — −2 쉽게 … +2 어렵게, 이 폰·언어마다): 낼 칸·쓰기 도움·선지(밑줄)·문단 난이도를 옮긴다.
  const [gauge, setGauge] = useState<Gauge>(() => readGauge(language));
  useEffect(() => {
    setGauge(readGauge(language));
  }, [language]);
  // 무작위 모양으로 낸 열쇠(측정 — quizStats.ts RANDOM_SHARE), 이번 묶음 문단(답이 오면 문단 난이도를 옮김).
  const randomKeys = useRef<Set<string>>(new Set());
  // 대화 채우기로 낸 열쇠 → 줄 지문(답이 오면 이 폰에 남김, curriculum/talkFill.ts).
  const talkIds = useRef(new Map<string, string>());
  const paraAsked = useRef<{ keys: Set<string>; errors: number } | null>(null);
  // 지금 묶음이 다시 볼 것인지(번갈아 내기), Logbank 오늘 카드가 맡긴 열쇠(curriculum/quizFocus.ts).
  const reviewBatch = useRef(false);
  const focusKeys = useRef<string[]>([]);
  // 이 묶음에서 문법·표현 열쇠를 낸 사다리 칸(ladder.ts) — 답이 오면 사다리를 옮긴다.
  const askedRung = useRef<Map<string, number>>(new Map());
  const [focusSerial, setFocusSerial] = useState(0);
  useEffect(() => {
    const take = () => {
      const focus = takeQuizFocus(language);
      if (!focus) return;
      focusKeys.current = focus.keys;
      setFocusSerial(focus.serial);
    };
    take();
    window.addEventListener(QUIZ_FOCUS_EVENT, take);
    return () => window.removeEventListener(QUIZ_FOCUS_EVENT, take);
  }, [language]);
  // 저장한 단어(lib/vocabulary.ts, 이 폰)는 수준과 상관없이 낱말 퀴즈 맨 앞.
  const [savedWords, setSavedWords] = useState<ReturnType<typeof loadVocabulary>>([]);
  const preview = useVocabPreviewOptional();
  useEffect(() => {
    setSavedWords(loadVocabulary());
  }, [language, preview?.savingWord]);
  const { known } = useCheckups(language);
  const mineWords = useMemo(() => new Set(savedWords.filter((one) => one.languageCode === language).map((one) => one.word.trim())), [savedWords, language]);
  // 낱말 원(curriculum/circle.ts) — 수준 어림(lv)과 본 낱말을 이 폰에.
  const circleStore = `quizCircle.v1.${language}`;
  const [circle, setCircle] = useState<Circle>(emptyCircle);
  const circleRef = useRef<Circle>(circle);
  useEffect(() => {
    let loaded: Circle = emptyCircle();
    try {
      const raw = JSON.parse(localStorage.getItem(circleStore) ?? "null") as Circle | null;
      if (raw && typeof raw.size === "number" && raw.items && typeof raw.items === "object") loaded = raw;
    } catch {
      // 이 폰에 없으면 처음부터.
    }
    circleRef.current = loaded;
    setCircle(loaded);
  }, [circleStore]);
  const saveCircle = (next: Circle) => {
    circleRef.current = next;
    setCircle(next);
    try {
      localStorage.setItem(circleStore, JSON.stringify(next));
    } catch {
      // 이번에만.
    }
  };
  const lastCircle = useRef<Set<string>>(new Set());
  const [circleNeed, setCircleNeed] = useState<string[]>([]);
  const bank = useWordBank(language, locale, known, null, stage, mineWords, circleNeed);
  const knownWord = (key: string) => knownState(known, key) === "known";
  // 낱말 묶음에 섞는 덩어리 표현(curriculum/expressionDeck.ts): 1~지금 단계, 문장구조와 같은 표현은 빠짐.
  const exprCards = useExpressionCards(language, locale, stage);
  // 넣어 둔 문법·표현 문제: 한국어 앱은 원문, 다른 앱 언어는 서버가 옮긴 뜻·까닭(server/preparedCopy.ts).
  const prepared = usePrepared(language, locale);
  // 사다리 3칸 틀린 곳 문항(spot-errors) — 묶음을 짜기 전에 미리 읽어 둔다.
  useEffect(() => {
    void loadSpots(language);
    void loadParas(language);
  }, [language]);
  const isDeckKey = (key: string) => key.startsWith("w|") || key.startsWith("e|");
  const cuts = stageCuts(language);
  // 원은 카드가 온 낱말로만 센다(카드 없는 낱말이 원 안에 남으면 원이 안 커짐).
  const circleOrder = useMemo(() => (bank ? bank.orderKeys.filter((key) => bank.ready.has(key)) : []), [bank]);
  const ranked = useMemo(() => bank?.ranked ?? [], [bank]);
  const rankOf = useMemo(() => new Map(ranked.map((key, index) => [key, index])), [ranked]);
  const mineKeys = useMemo(() => [...mineWords].map((word) => wordKey(word)), [mineWords]);
  const levelPick = (n: number, options: { want?: boolean; skip?: ReadonlySet<string> } = {}) => {
    if (!bank) return [] as string[];
    const usable = (key: string) => bank.ready.has(key);
    const mine = mineKeys.filter((key) => !circleRef.current.items[key] && !knownWord(key) && !options.skip?.has(key) && (options.want || usable(key))).slice(0, n);
    // 게이지가 단어 경계도 옮김(+는 더 어려운 낱말, −는 쉬운 낱말 — 기록된 경계는 그대로).
    const lv = levelOf(circleRef.current, stage, cuts);
    const rest = pickLevelWords(circleRef.current, { ...lv, b: lv.b * gaugeWordScale(gauge) }, { n: n - mine.length, ranked, cuts, usable, known: knownWord, skip: new Set([...(options.skip ?? []), ...mine]), want: options.want });
    return [...mine, ...rest];
  };
  // 수준 근처인데 아직 카드가 없는 낱말(열둘까지)과, 곧 낼 그림의 낱말 — 그 묶음을 받아 오게.
  const needKey = bank ? [...levelPick(16, { want: true }).filter((key) => !bank.ready.has(key)).slice(0, 12), ...upcomingPictureKeys(language, 8).filter((key) => !bank.ready.has(key))].join("\n") : "";
  useEffect(() => {
    // 열쇠 안에 "|"가 있어(w|낱말) 줄바꿈으로 잇고 나눈다.
    setCircleNeed(needKey ? needKey.split("\n") : []);
  }, [needKey]);
  // 대화의 튜터 줄 중 걸러진 것을 모두의 문제은행에 내놓는다(사용자 2026-11-24 "튜터 발화는 전체 사용자 공용 문장으로") — Quizbank를 열 때마다
  // 아직 안 보낸 줄을 다섯씩 네 번까지(보낸 줄은 이 폰이 기억, offerBank). 설정 talkShare — 기본 켬, AI 대화 ⋮에서 끔.
  const bankReady = Boolean(bank?.total);
  useEffect(() => {
    if (!bankReady || !talkShareOn()) return;
    const frequency = (peekBank(language) ?? []).map((word) => word.w);
    if (!frequency.length) return;
    const words = commonWords(language, frequency);
    const offers: { key: string; text: string; stage: number }[] = [];
    for (const conv of readTalks(language)) {
      for (const line of conv) {
        if (!shareable(language, line, words)) continue;
        const hit = hitsIn(language, line.text, 5)[0];
        // 소재 조각이 안 잡힌 줄은 "g" — 서버가 어느 문법 칸 문장인지 고른다(server/qbank.ts offerGrammar).
        if (!offers.some((one) => one.text === line.text)) offers.push({ key: hit?.key ?? "g", text: line.text, stage });
      }
    }
    if (!offers.length) return;
    void (async () => {
      for (let i = 0; i < 4; i += 1) await offerBank(language, offers.slice(-60));
    })();
  }, [language, stage, bankReady]);
  useEffect(() => {
    setLog(readQuizLog(language));
  }, [language]);
  // 다른 화면(소재 수업)이 쓴 기록을 다시 읽는다.
  useEffect(() => {
    const reload = (event: Event) => {
      if ((event as CustomEvent<string>).detail === language) setLog(readQuizLog(language));
    };
    window.addEventListener(QUIZ_LOG_EVENT, reload);
    return () => window.removeEventListener(QUIZ_LOG_EVENT, reload);
  }, [language]);
  useEffect(() => {
    setReview(initialReview);
  }, [initialReview]);
  useEffect(() => {
    const on = (event: Event) => {
      const detail = (event as CustomEvent<{ language: string; review: ReviewMap }>).detail;
      if (detail?.language === language) setReview(detail.review);
    };
    window.addEventListener(REVIEW_EVENT, on);
    return () => window.removeEventListener(REVIEW_EVENT, on);
  }, [language]);
  // 대화에서 막힌 것: 노트 카드 + 이 폰의 표현 보기 → 퀴즈 재료(틀린 곳 고치기)로 넘긴다.
  const cardsKey = cards.map((card) => `${card.at}`).join(",");
  const gaps = useMemo(() => {
    const list = mergeGaps(gapsFromCards(language, cards), typeof window === "undefined" ? [] : readLocalGaps(language));
    registerQuizSources(language, list.map((gap) => ({ key: gap.key, sources: gapSources(gap) })));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, cardsKey, now]);
  // 튜터가 고친 내 줄(틀린 곳 찾아 고치기 재료): 막힌 것의 고친 줄 + 같은 틀을 두 번 고친 줄(redo, f|틀).
  const spotCards = useMemo(() => {
    const map = new Map<string, QuizCard>();
    for (const item of redo) map.set(`f|${item.frame}`, item.card);
    for (const gap of gaps) if (gap.card && !map.has(gap.key)) map.set(gap.key, gap.card);
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gaps, redo.map((item) => `${item.frame}:${item.card.wrong}`).join("|")]);

  // 시각 전에 돌아가도 훅 수는 같아야 한다. 아래에서 부르면 다시 그릴 때 훅이 늘어 화면이 멈춘다.
  const answered = useAnsweredToday(language);

  if (!now) return null;

  // 결과를 열쇠마다(묶음 퀴즈는 여럿을 한 번에 — 상태를 한 번에 고쳐 덮어쓰지 않게).
  // seen = 봤음만(맞나 틀리나의 카드 낱말 — 그 문제는 문법을 물음): 장부·기록·익힘에 안 셈.
  const finishMany = (all: readonly { key: string; correct: boolean; review?: string; shape?: "c" | "t"; miss?: string; seen?: boolean }[]) => {
    const results = all.filter((one) => !one.seen);
    if (!results.length) return;
    let logged = log;
    let ladder = readLadder(language);
    let reach = readReach(language, stage);
    // 이 답 전에 그 칸을 본 적 있나(처음 보는 칸을 1칸에서 바로 맞히면 두 칸 위로).
    for (const { key, correct, shape, miss } of results) {
      const talkId = talkIds.current.get(key);
      if (talkId) {
        noteFill(language, talkId, correct, Math.floor(Date.now() / 1000));
        talkIds.current.delete(key);
      }
      noteQuizDay(language, localDay(), correct, key, shape, miss);
      logged = recordQuiz(logged, key, correct);
      // 사다리(문법·표현): 낸 칸에서 맞으면 다음 칸, 틀리면 그 칸(ladder.ts). 무작위 모양(측정)으로 낸 것은 사다리를 안 옮김.
      const rung = askedRung.current.get(key);
      const random = randomKeys.current.has(key);
      const kind = kindOf(key);
      if (kind) noteStat(language, statField(kind, rung ?? 0, stage, gauge, random, correct));
      if (rung !== undefined) {
        // 무작위 칸도 지금 칸 이상이라, 맞히면 사다리를 올린다(틀린 것은 측정이라 안 내림).
        if (!random || correct) {
          const was = rungOf(ladder, key);
          ladder = stepLadder(ladder, key, rung, correct);
          // 다음 칸(틀린 곳)을 낼 수 없으면 끝으로 — 표현, 틀린 곳 문항이 없는 문법 칸.
          if (rungOf(ladder, key) === 3 && (key.startsWith("e|") || !spotsFor(language, key).length)) ladder = { ...ladder, [key]: DONE };
          // 칸을 끝냈으면 이번 회차에 낸 문장을 남긴다 — 다음 회차엔 다른 문장으로(ladder.ts nextRound).
          if (was < DONE && rungOf(ladder, key) >= DONE) saveRound(language, noteRoundUsed(readRound(language), key, askedTexts(language, key)));
        }
        askedRung.current.delete(key);
        randomKeys.current.delete(key);
      }
    }
    saveLadder(language, ladder);
    // 문법·표현이 닿은 단계(ladder.ts stepReach): 넣어 둔 칸의 답만, 그 칸 단계로.
    for (const { key, correct } of results) {
      const item = prepared?.find((one) => one.key === key);
      if (item) reach = stepReach(reach, stage, item.stage, correct);
    }
    saveReach(language, reach);
    // 문단 답(묶음 퀴즈 spots — 틀린 곳마다 한 결과): 다 맞히면 문단 난이도 한 칸 위, 둘 이상 놓치면 아래(ladder.ts stepPara).
    const para = paraAsked.current;
    if (para && results.every((one) => para.keys.has(one.key))) {
      const missed = results.filter((one) => !one.correct).length;
      savePara(language, stepPara(readPara(language, stage), localDay(), para.errors, missed));
      paraAsked.current = null;
    }
    setLog(logged);
    saveQuizLog(language, logged, false);
    // 다시 볼 것에서 온 것은 결과 그대로, 한 번 맞히면 익힘 — 이미 익힘이고 다시 볼 것도 아니면 확인 날일 때만 서버에.
    const check: Record<string, boolean> = {};
    for (const { key, correct, review: fromReview } of results) {
      if (!fromReview && !review[key] && correct && known[key] && !confirmDue({ [key]: known[key]! }, Date.now()).length) continue;
      check[key] = correct;
    }
    if (!Object.keys(check).length) return;
    void fetch(apiUrl("/api/curriculum/scripts"), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...entitlementHeaders(isPremium) },
      body: JSON.stringify({ language, check, quiz: true }),
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { review?: ReviewMap; known?: unknown } | null) => {
        if (body?.review) announceReview(language, body.review);
        if (body?.known) announceKnown(language, body.known);
      })
      .catch(() => undefined);
  };
  /** 그 문법 칸의 틀린 곳 문항 하나(최근에 안 낸 것 먼저, 묶음마다 돌림). */
  const spotOf = (key: string) => {
    const list = spotsFor(language, key);
    if (!list.length) return null;
    const asked = askedTexts(language, key);
    const fresh = list.filter((one) => !asked.includes(one.lines[0] ?? ""));
    const pool = fresh.length ? fresh : list;
    return pool[(round + key.length) % pool.length] ?? null;
  };
  /** 넣어 둔 칸 + 문제은행이 만든 그 칸 문장(문법 칸만, preparedQuiz.ts grownVariants — 앱 언어 뜻·까닭이 온 것). */
  const grown = (item: PreparedItem): PreparedItem => (item.kind === "grammar" ? withGrown(item, grownVariants(grownItems(language, item.key), locale)) : item);
  /** 문법·표현 열쇠 하나 → 사다리 칸 문제(ladderQuiz.ts). 낸 칸을 기억해 답이 오면 사다리를 옮긴다. */
  const ladderAsk = (key: string, events: readonly { k: string; src: string }[], ladder: ReturnType<typeof readLadder>, item?: PreparedItem): QuizQuestion | null => {
    const prep = item ?? prepared?.find((one) => one.key === key);
    // 열에 하나는 측정으로 칸을 무작위로(quizStats.ts — 지금 칸 이상에서만, 사다리는 맞혔을 때만 옮김). 게이지는 칸이 아니라 문장 단계와 고르기 모양(gaugeStage·level).
    const random = Math.random() < RANDOM_SHARE;
    const reached = Math.min(DONE - 1, rungOf(ladder, key));
    const current = random ? reached + Math.floor(Math.random() * (DONE - reached)) : reached;
    const turn = preparedTurn(events, key);
    const seenLines = [...askedTexts(language, key), ...(readRound(language).used[key] ?? [])];
    const fresh = prep ? turnFresh(grown(prep), turn, seenLines) : null;
    // 다른 문장이 없어 본 문장이 또 나오면 고르기 대신 빈칸 쓰기로 — 같은 문장·같은 보기면 답을 외워 맞힌다(체감 점검 2026-11-27 easy-repeat "Do you have ___ water?" 세 번).
    const again = Boolean(fresh && current === 1 && seenLines.includes(fresh.line));
    const made = fresh
      ? grammarAsk(fresh, again ? 2 : current, spotOf(key), language, { numbered: true, stage, level: gauge, choices: again ? [] : grownChoices(grownItems(language, key), locale), turn })
      : key.startsWith("e|")
        ? expressionAsk(language, key, current, `${day}-${round}`)
        : null;
    if (!made) return null;
    askedRung.current.set(key, made.rung);
    if (random) randomKeys.current.add(key);
    return made.question;
  };
  // 카드 문제 하나: 낱말은 한 모양(뜻 묻기), 문법·표현은 사다리.
  const askCard = (key: string, events: readonly { k: string; src: string }[], ladder: ReturnType<typeof readLadder>, seed: string): QuizQuestion | null => {
    // 낱말은 한 모양 — 예문 속 그 낱말의 뜻(고르기, 그럴듯한 보기가 셋 안 모이면 스스로 체크). 퀴즈 다시 짜기 3단계(사용자 2026-11-10).
    if (key.startsWith("w|")) return cardQuiz(language, key, "hide", seed);
    return ladderAsk(key, events, ladder);
  };
  /** 열쇠마다 카드 문제, 카드가 없는 열쇠(문법·문장구조 등)는 old(묶음 퀴즈)로 — 순서는 받은 대로. */
  const askKeys = (keys: readonly string[], old: (rest: readonly string[]) => { keys: string[]; questions: QuizQuestion[] }): { keys: string[]; questions: QuizQuestion[] } => {
    const ledgerNow = readLedger(language);
    const ladder = readLadder(language);
    const made = keys.map((key) => ({ key, question: askCard(key, ledgerNow, ladder, `${day}-${round}`) }));
    // 낱말은 카드(뜻 묻기)가 없으면 빼고 넘어간다 — 다른 모양(빈칸 쓰기)으로 대신 내지 않는다(퀴즈 다시 짜기 3단계).
    const rest = made.filter((one) => !one.question && !one.key.startsWith("w|")).map((one) => one.key);
    const back = rest.length ? old(rest) : { keys: [], questions: [] };
    const byKey = new Map(back.keys.map((key, index) => [key, back.questions[index]!] as const));
    const out: { keys: string[]; questions: QuizQuestion[] } = { keys: [], questions: [] };
    for (const one of made) {
      const question = one.question ?? byKey.get(one.key);
      if (!question) continue;
      out.keys.push(one.key);
      out.questions.push(question);
    }
    return out;
  };
  /** 맡긴 열쇠 묶음. */
  const keysBatch = (keys: readonly string[]) => {
    void growBank(language, locale, keys.map((key) => ({ key, stage })));
    const made = askKeys(keys, (rest) => bundleQuiz(language, rest, { seed: `${day}-${round}`, stage, style: "type", fallback: "choose", strict: true }));
    return made.questions.length ? made : null;
  };
  /** 다시 볼 것 묶음 — 장부·체크 셋에서(오늘 카드와 같은 기록, todayCards.ts reviewKeys), 방금 묶음에 나온 열쇠는 빼고. */
  /** 대화 채우기(curriculum/talkFill.ts): 이 폰 채팅·통화에서 고침받은 줄 먼저, 그다음 소재가 든 줄 — 낸 것은 답이 오면 이 폰에 남김. */
  const talkTake = (n: number): { keys: string[]; questions: QuizQuestion[] } => {
    const made = talkFills(language, readTalks(language), { stage: gaugeStage(readReach(language, stage).s, gauge), memo: readFillMemo(language), now: Math.floor(Date.now() / 1000), n: n + 2 }).filter((one) => !lastCircle.current.has(one.key)).slice(0, n);
    for (const one of made) talkIds.current.set(one.key, one.id);
    return { keys: made.map((one) => one.key), questions: made.map((one) => one.question) };
  };
  const reviewBatchOf = () => {
    const ledger = readLedger(language);
    const keys = ledgerReview({ events: ledger, states: checkStates(ledger), now: Math.floor(Date.now() / 1000), today: (t) => dayOfSeconds(t) }).filter((key) => !lastCircle.current.has(key));
    void growBank(language, locale, keys.slice(0, 16).map((key) => ({ key, stage })));
    const made = askKeys(keys.slice(0, 8), (rest) => bundleQuiz(language, rest, { seed: `${day}-${round}`, stage, style: "type", fallback: "choose", strict: true, spots: { cards: spotCards, anyCard: true } }));
    // 다시 볼 것 묶음 앞에 대화 채우기 둘까지(대화에서 고침받은 것이 다시 볼 것의 맨 앞).
    const talk = talkTake(2);
    const all = { keys: [...talk.keys, ...made.keys], questions: [...talk.questions, ...made.questions] };
    return all.questions.length ? all : null;
  };
  const takeBatch = (made: { keys: string[]; questions: QuizQuestion[] } | null): QuizBatch | null => {
    if (!made) return null;
    setRound((n) => n + 1);
    return made;
  };
  const recordOne = (one: { key: string; correct: boolean; skipped: boolean; shape?: "c" | "t"; miss?: string; seen?: boolean }) => {
    // 그림 문제는 봤음만 — 맞혀도 경계를 안 옮기고, 틀려도 복습·장부에 안 넣는다.
    if (one.seen) return;
    const fromReview = reviewBatch.current;
    // "모르겠어요"·답 보기는 원에서는 틀림으로(다시 나오게), 장부에도 틀림(miss).
    if (one.skipped && one.key && !fromReview && bank && isDeckKey(one.key)) saveCircle(trimCircle(growCircle(noteAnswer(circleRef.current, one.key, false, Date.now()), circleOrder, knownWord)));
    if (one.skipped && one.key) noteLedger(language, [{ k: one.key, src: "quiz", r: "miss", ...(one.shape ? { m: one.shape === "t" ? "write" : "pick" } : {}) }]);
    if (one.skipped || !one.key) return;
    if (!fromReview && bank && isDeckKey(one.key)) {
      const before = circleRef.current;
      const rank = rankOf.get(one.key);
      if (rank !== undefined) {
        // 수준 맞추기: 처음 보는 낱말(고르기)은 찍어 맞힐 몫을 빼고 경계를 고치고, 경계보다 한참 위를 틀린 것은 "아직 이른 낱말"로.
        const fresh = !before.items[one.key] || Boolean(before.items[one.key]!.e);
        const lv = levelOf(before, stage, cuts);
        const early = fresh && tooEarly(lv, rank, one.correct);
        const next = noteAnswer(before, one.key, one.correct, Date.now(), early);
        saveCircle(trimCircle({ ...next, lv: noteLevelBatch(lv, rank, one.correct, { choose: fresh, total: ranked.length, fresh }) }));
      } else saveCircle(trimCircle(growCircle(noteAnswer(before, one.key, one.correct, Date.now()), circleOrder, knownWord)));
    }
    finishMany([{ key: one.key, correct: one.correct, review: review[one.key] ? one.key : undefined, shape: one.shape, miss: one.miss }]);
  };
  /** 새 묶음: 수준 근처 낱말 + 아래 단계 "아마 앎" 하나 + 아직 안 본 표현 하나 + 넣어 둔 문법·표현 문제. */
  const makeFresh = (): QuizBatch | null => {
    if (!bank || !ranked.length) return null;
    // 종류 비율(ladder.ts kindShares — 단어 40 · 문법 35 · 표현 25, 1~2단계 50 · 30 · 20, 최근 14일 틀린 비율이 높은 쪽으로).
    // 요즘 연달아 다 맞힌 종류는 잠깐 줄임(recentRuns — 이틀, 틀리면 바로 원래대로).
    const ledgerNow = readLedger(language);
    const nowSec = Math.floor(Date.now() / 1000);
    const counts = kindCounts(BATCH_SIZE, kindShares(stage, missRates(ledgerNow, nowSec), recentRuns(ledgerNow, nowSec)));
    const keys = levelPick(Math.max(0, counts.w - 1), { skip: new Set([...lastCircle.current, ...rightToday(readLedger(language), Math.floor(Date.now() / 1000))]) });
    if (keys.length) {
      const low = presumedWords(circleRef.current, levelOf(circleRef.current, stage, cuts), { ranked, usable: (key) => bank.ready.has(key), known: knownWord, n: 1, seed: round });
      for (const one of low) if (!keys.includes(one) && !lastCircle.current.has(one)) keys.splice(Math.min(2, keys.length), 0, one);
    }
    // 넣어 둔 표현 문제가 없는 언어(영어 말고는 문법만 넣어 둠)는 표현 카드를 둘째 자리에.
    if (!prepared?.some((item) => item.kind === "expression")) {
      // 첫 측정(firstCheck.ts measured)의 표현 단계부터 — 그 아래 단계는 본 표현 네 개에 하나만 끼워 확인(사용자 2026-11-09 "어쩌다 한 번이면 괜찮").
      // 몇 번째인지는 본 표현 수로 센다(묶음 번호는 다시 볼 것 묶음과 번갈아 홀짝이 고정).
      const exprSeen = (key: string) => Boolean(circleRef.current.items[key]) || knownWord(key);
      const placed = measured(language);
      const exprFrom = placed && exprCards.deck.filter((one) => exprSeen(one.key)).length % 4 !== 3 ? placed.expression : undefined;
      const more = nextExpressions(exprCards.deck, { seen: exprSeen, ready: (key) => exprCards.ready.has(key), skip: new Set([...lastCircle.current, ...rightToday(readLedger(language), Math.floor(Date.now() / 1000))]), ...(exprFrom ? { from: exprFrom } : {}) }).slice(0, counts.e);
      keys.splice(Math.min(1, keys.length), 0, ...more);
    }
    // 같은 단계 문법은 이 학습자에게 무거운 칸(모국어·아는 언어에 없는 개념)부터 — 프로필 모국어 → 국적 → 앱 언어.
    const speaks = learnerLanguages(factsOf(readCachedAccount()?.profile.facts), locale).known;
    // 칸마다 마지막으로 퀴즈에 낸 때(이 폰 장부) — 오래된 칸부터 돌린다.
    const lastAsked = new Map<string, number>();
    for (const event of readLedger(language)) if (event.src === "quiz" && event.t > (lastAsked.get(event.k) ?? 0)) lastAsked.set(event.k, event.t);
    // 회차(ladder.ts nextRound): 1~5단계 문법 칸을 다 끝냈고 새 문장이 있는 칸이 있으면 그 칸들을 다시 1칸부터, 단계도 첫 측정 단계부터 다시.
    if (prepared?.length) {
      const roundNow = readRound(language);
      // 문법 칸끼리만 — 표현은 새 문장이 아직 없어 문법이 표현을 기다리지 않게.
      const opened = nextRound(prepared.filter((item) => item.kind === "grammar").map((item) => item.key), readLadder(language), roundNow, (key) => {
        const item = prepared.find((one) => one.key === key);
        const used = new Set(roundNow.used[key] ?? []);
        if (!item) return false;
        const all = grown(item);
        return [all.line, ...(all.variants ?? []).map((one) => one.line)].some((line) => !used.has(line));
      });
      if (opened) {
        saveLadder(language, opened.ladder);
        saveRound(language, opened.round);
        saveReach(language, { s: Math.max(1, stage), n: 0, ok: 0 });
      }
    }
    // 유형 먼저(ladder.ts axisOf): 지금 축(고르기 → 빈칸 → 틀린 곳)의 문법 칸만, 퀴즈로 닿은 단계까지(readReach). 축이 바뀌면 단계를 첫 측정 단계부터 다시,
    // 그 축의 그 단계 칸을 다 지나면 위로(climbCleared). 표현은 축과 상관없이 제 사다리.
    const ladderOpen = readLadder(language);
    const grammarItems = prepared?.filter((item) => item.kind === "grammar") ?? [];
    // 게이지를 올렸으면 그 아래 단계 칸은 축을 정할 때 안 셈(건너뜀 — 게이지를 내리면 다시 나옴).
    const lift = gauge > 0 ? gaugeStage(readReach(language, stage).s, gauge) : 0;
    const axisItems = lift ? grammarItems.filter((item) => item.stage >= lift) : grammarItems;
    const axis = axisOf((axisItems.length ? axisItems : grammarItems).map((item) => item.key), ladderOpen);
    let reachBase = readReach(language, stage);
    const roundAxis = readRound(language);
    if (axis && roundAxis.a !== axis) {
      saveRound(language, { ...roundAxis, a: axis });
      reachBase = { s: Math.max(1, stage), n: 0, ok: 0 };
    }
    const reachNow = axis ? climbCleared(reachBase, stage, (s) => grammarItems.some((item) => item.stage === s && rungOf(ladderOpen, item.key) === axis)) : reachBase;
    if (prepared) saveReach(language, reachNow);
    const offAxis = grammarItems.filter((item) => rungOf(ladderOpen, item.key) !== axis).map((item) => item.key);
    const rest = preparedRest(language, prepared);
    const pickOpts = { lastAt: (key: string) => lastAsked.get(key) ?? 0, ...(speaks.length ? { weight: (key: string) => knownSlotWeight(speaks, language, key) } : {}) };
    const head = prepared ? pickPrepared(prepared, { stage: gaugeStage(reachNow.s, gauge), grammar: counts.g, expression: prepared.some((item) => item.kind === "expression") ? counts.e : 0, skip: new Set([...lastCircle.current, ...rest, ...offAxis]), ...pickOpts }) : [];
    // 섞기: 문법이 둘 이상이면 하나는 이 축을 이미 지난 칸에서 다음 유형으로(쓰는 차례가 첫 주부터, 간격 두고 다시 봄).
    if (prepared && axis && axis < 3 && head.filter((item) => item.kind === "grammar").length >= 2) {
      const ahead = pickPrepared(prepared, { stage: 5, grammar: 1, expression: 0, skip: new Set([...lastCircle.current, ...rest, ...grammarItems.filter((item) => rungOf(ladderOpen, item.key) !== axis + 1).map((item) => item.key)]), ...pickOpts })[0];
      const at = head.map((item) => item.kind).lastIndexOf("grammar");
      if (ahead && at >= 0) head.splice(at, 1, ahead);
    }
    lastCircle.current = new Set([...head.map((item) => item.key), ...keys]);
    if (!keys.length && !head.length) return null;
    // 문법 칸은 낼 때마다 다음 회차 문장을 미리 부탁(서버가 칸마다 넷까지 만들고 판정, 모두가 같이 씀 — server/qbank.ts makeGrammar).
    void growBank(language, locale, [...head.filter((item) => item.kind === "grammar").map((item) => ({ key: item.key, stage: item.stage })), ...keys.map((key) => ({ key, stage }))]);
    // 다음 묶음에 나올 새 낱말도 미리(문제은행 미리 받기).
    void growBank(language, locale, levelPick(8, { skip: new Set(keys) }).map((key) => ({ key, stage })));
    const questions: QuizQuestion[] = [];
    const used: string[] = [];
    // 같은 칸은 나올 때마다 다른 문장(바꾼 사전 예문이 있는 칸만) — 이 폰 장부의 그 칸 퀴즈 답 수로 차례.
    const asked = readLedger(language);
    const ladderNow = readLadder(language);
    for (const item of head) {
      const made = ladderAsk(item.key, asked, ladderNow, item);
      if (made) {
        questions.push(made);
        used.push(item.key);
      }
    }
    // 대화 채우기 하나를 묶음 맨 앞에(있을 때 — 고침받은 내 줄 먼저).
    const talk = talkTake(1);
    questions.unshift(...talk.questions);
    used.unshift(...talk.keys);
    // 만들어 둔 그림은 단어 문제와 따로, 아직 안 낸 것부터 하나에 하나씩. 이 묶음의 단어 칸은 그대로 예문 뜻.
    const picture = nextPictureQuiz(language, `${day}-${round}`, new Set([...keys, ...used]));
    if (picture) {
      questions.splice(talk.questions.length, 0, picture.question);
      used.splice(talk.keys.length, 0, picture.key);
      lastCircle.current.add(picture.key);
    }
    // 낱말·표현은 카드 한 장에서 한 칸 가림(카드가 없을 때만 넣어 둔 영어 단어 문제·묶음 퀴즈).
    for (const key of keys) {
      const question = askCard(key, asked, ladderNow, `${day}-${round}`) ?? (key.startsWith("w|") ? undefined : bundleQuiz(language, [key], { seed: `${day}-${round}-${key}`, stage, style: "choose", fallback: "type", strict: true }).questions[0]);
      if (question) {
        questions.push(question);
        used.push(key);
      }
    }
    // 문단(5단계): 단계·하루 수에 맞으면 묶음 끝에 하나(ladder.ts paraDue) — 난이도 P1~P4는 이 폰 기록 + 게이지(올리면 한 칸 위).
    const paraState = readPara(language, stage);
    if (paraDue(stage, round, paraState, localDay())) {
      const level = Math.min(4, Math.max(1, paraState.lv + (gauge >= 1 ? 1 : gauge <= -2 ? -1 : 0)));
      const seen = new Set(askedTexts(language, "para"));
      const pool = parasAt(language, level).filter((one) => !seen.has(one.lines.join("\n")));
      const item = pool[round % Math.max(1, pool.length)];
      const question = item ? paragraphQuestion(item, language, stage <= 2) : null;
      if (item && question && question.kind === "spots") {
        noteAsked(language, "para", item.lines.join("\n"));
        questions.push(question);
        used.push(question.errors[0]!.key);
        paraAsked.current = { keys: new Set(question.errors.map((one) => one.key)), errors: question.errors.length };
      }
    }
    return questions.length ? takeBatch({ keys: used, questions }) : null;
  };
  const keepMake = (): QuizBatch | null => {
    if (focusKeys.current.length) {
      const keys = focusKeys.current.slice(0, 5);
      focusKeys.current = focusKeys.current.slice(5);
      reviewBatch.current = false;
      const made = keysBatch(keys);
      if (made) return takeBatch(made);
    }
    // 다시 볼 것이 있으면 새 묶음과 번갈아(연달아 다시 볼 것만 나오지 않게), 새 것이 떨어지면 다시 볼 것만.
    if (!reviewBatch.current) {
      const due = reviewBatchOf();
      if (due) {
        reviewBatch.current = true;
        lastCircle.current = new Set(due.keys);
        return takeBatch(due);
      }
    }
    reviewBatch.current = false;
    const fresh = makeFresh();
    if (fresh) return fresh;
    const due = reviewBatchOf();
    if (!due) return null;
    reviewBatch.current = true;
    return takeBatch(due);
  };
  const moveGauge = (to: number) => {
    const next = Math.max(-2, Math.min(2, to)) as Gauge;
    if (next === gauge) return;
    noteStat(language, gaugeField(gauge, next, stage));
    saveGauge(language, next);
    setGauge(next);
  };
  const keepBody = (
    <div data-keep-learning data-focus-serial={focusSerial}>
      {/* 게이지: 이름표(discoverLevelLabel) + 오른쪽으로 갈수록 높아지는 막대 다섯(지금 칸까지 채움) — 글 설명 없이 난이도 조절로 보이게(사용자 2026-11-22 C안). 다음 묶음부터 바뀐다. */}
      <div data-quiz-gauge={gauge} className="mb-2 flex items-center gap-1.5">
        <span data-quiz-gauge-name className="me-auto text-caption text-slate-400">
          {ui.discoverLevelLabel}
        </span>
        <button type="button" aria-label={ui.gaugeEasier} title={ui.gaugeEasier} onClick={() => moveGauge(gauge - 1)} disabled={gauge <= -2} className="h-6 w-6 rounded-full border border-line text-caption text-slate-300 disabled:opacity-30">
          −
        </button>
        <span className="flex h-5 items-end gap-1" dir="ltr">
          {[-2, -1, 0, 1, 2].map((dot, i) => (
            <button
              key={dot}
              type="button"
              aria-label={`${ui.discoverLevelLabel} ${i + 1}`}
              aria-pressed={dot === gauge}
              onClick={() => moveGauge(dot)}
              className={`w-1.5 rounded-full ${["h-1.5", "h-2.5", "h-3.5", "h-4", "h-5"][i]} ${dot <= gauge ? "bg-good" : "bg-slate-600"}`}
            />
          ))}
        </span>
        <button type="button" aria-label={ui.gaugeHarder} title={ui.gaugeHarder} onClick={() => moveGauge(gauge + 1)} disabled={gauge >= 2} className="h-6 w-6 rounded-full border border-line text-caption text-slate-300 disabled:opacity-30">
          +
        </button>
        <span data-today-goal aria-label={ui.notebookToday} className={`ms-1 shrink-0 text-note tabular-nums ${answered >= TODAY_GOAL ? "text-good" : "text-slate-300"}`}>{`${Math.min(answered, TODAY_GOAL)}/${TODAY_GOAL}`}</span>
      </div>
      {/* Today line above the question — the cell that grew lights up briefly (same numbers as the Logbank today line). */}
      <InlineQuiz
        ui={ui}
        locale={locale}
        language={language}
        explainLink={false}
        resetKey={`${language}|${focusSerial}`}
        make={keepMake}
        adKey="keep"
        retryKey={`${bank?.next.length ?? -1}|${bank?.ready.size ?? 0}|${spotCards.size}|${prepared?.length ?? -1}`}
        onResult={recordOne}
        onParts={(parts) =>
          // 복합 문제: 소재마다 한 번에(따로 부르면 기록이 서로 덮임).
          finishMany(parts.map((part) => ({ key: part.key, correct: part.correct, review: review[part.key] ? part.key : undefined, ...(part.seen ? { seen: true } : {}), ...(part.shape ? { shape: part.shape } : {}) })))
        }
        dictDoor
        empty={
          !bank || !ranked.length ? (
            <p className="px-1 py-2 text-caption text-slate-400">…</p>
          ) : (
            <p className="px-1 py-2 text-caption text-slate-400">✓ {ui.planAllDone}</p>
          )
        }
      />
      <TodayCards ui={ui} language={language} locale={locale} />
    </div>
  );
  return children({
    keep: { summary: null, body: keepBody },
    review: { summary: null, body: null },
    overlays: null,
  });
}

/** 넣어 둔 칸이 나온 횟수 — 퀴즈와 첫 측정·실력 확인(exam) 답을 같이 센다(첫 측정에서 본 문장 다음 문장부터). */
function preparedTurn(events: readonly { k: string; src: string }[], key: string): number {
  return events.filter((one) => one.k === key && (one.src === "quiz" || one.src === "exam")).length;
}

/** 새 묶음 문제 수(종류 비율로 나눔, ladder.ts kindCounts). */
const BATCH_SIZE = 7;
