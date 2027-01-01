"use client";

import { DictNotesToggle } from "@/components/studyMap/DictNotes";
import { noteSpot } from "@/lib/resumeSpot";
import { useEffect, useMemo, useRef, useState } from "react";
import { FullScreenLayer, PeekLayer } from "@/components/FullScreenLayer";
import { NativeAdSlot, useNativeRefresh } from "@/components/NativeAdSlot";
import { typedLine } from "@/lib/speech/sayLine";
import { typedMatches } from "@/lib/roleplay/practice";
import { fillBlank } from "@/lib/curriculum/scriptChoice";
import { TTSButton } from "@/components/TTSButton";
import { usePremium } from "@/contexts/PremiumContext";
import { apiUrl } from "@/lib/apiBase";
import { entitlementHeaders } from "@/lib/billing/billingService";
import type { UICopy } from "@/lib/copy";
import { wordQuizOpen } from "@/lib/exams";
import { fallbackTurns, lessonPassed, type FrameLesson as Lesson, type LessonStep, type LessonTurn } from "@/lib/curriculum/frameLesson";
import { noteDayResult } from "@/lib/curriculum/dayLog";
import type { Frame } from "@/lib/curriculum/frames";
import { markPracticed } from "@/lib/curriculum/practicedToday";
import type { FixedLesson as Fixed } from "@/lib/curriculum/fixedLessons/check";
import { fixedQuizQuestions } from "@/lib/curriculum/fixedLessons/toQuiz";
import { FixedExplain } from "@/components/studyMap/FixedExplain";
import { GrammarExplain } from "@/components/studyMap/GrammarExplain";
import type { GrammarLesson } from "@/lib/curriculum/fixedLessons/grammar";
import { openLesson } from "@/lib/appIntents";
import { ladderFor } from "@/lib/curriculum/stages/index";
import { askedTexts, lessonQuiz, pieceOf, quizSources, type QuizQuestion } from "@/lib/curriculum/quiz";
import { usePrepared } from "@/lib/curriculum/preparedLoad";
import { turnFresh } from "@/lib/curriculum/preparedQuiz";
import { preparedLessonQuiz } from "@/lib/curriculum/ladderQuiz";
import { maskAnswers } from "@/lib/curriculum/lessonTitle";
import { loadSpots, spotsFor } from "@/lib/curriculum/spotLoad";
import { pieceIn, type LessonScene } from "@/lib/curriculum/lessonKey";
import { growBank } from "@/lib/curriculum/qbank";
import { noteQuizLog } from "@/lib/curriculum/quizLogStore";
import { grammarCard, loadGrammarPage } from "@/lib/curriculum/grammarBook/en";
import { glossFor, quizGloss, SCRIPT_VOICES, type ScriptGloss } from "@/lib/curriculum/stageScripts";
import { learningLanguageSpeechTag, type LearningLanguageCode } from "@/lib/learningLanguages";
import { useAllStageGlosses } from "@/lib/curriculum/useStageGlosses";
import type { Practice } from "@/lib/roleplay/practice";
import { playTts, stopTts } from "@/lib/ttsPlayer";
import { QuestionView, type Answer } from "@/components/studyMap/QuizPlayer";
import { LineGrade } from "@/components/studyMap/LineParts";
import { SaidWithMistakes } from "@/components/RoleplayReview";

/**
 * 문장구조 수업(curriculum/frameLesson.ts, 2026-10-30 사용자 "일반적인 설명(문법, 구문) > 문제풀이 > 대화" → 주고받기형):
 * ① 설명 — 틀·뜻·짧은 설명(서버가 틀마다 한 번 만든 것)·예문 넷(뜻·🔊)
 * ② 퀴즈 — 그 틀 문제 세 개(빈칸·순서 등, 틀리면 설명을 다시 볼 수 있음)
 * ③ 대화 — 상대 줄을 듣고(🔊 자동) 그 틀로 대답, 뜻으로 판단(대본 "내 말로"와 같음). 원문 보기 없이 모두 맞히면 그 틀 익힘.
 */

/** 조각이 틀에서 나오는 자리(없으면 맨 뒤). */
const partAt = (pattern: string, piece: string) => (pattern.indexOf(piece) < 0 ? pattern.length : pattern.indexOf(piece));

type TalkResult = { heard: string; practice: Practice | null; good: boolean; revealed: boolean };

/** Stagebank 표현·문법 칸 하나(2026-11-01 설계 — 문장구조 수업과 같은 화면, 퀴즈 칸 없이 설명 › 대화). */
export type LessonSubject = { key: string; kind: "expression" | "grammar"; stage: number; title?: string };
type Example = { text: string; gloss: ScriptGloss; slot?: string };

export function FrameLesson({
  ui,
  locale,
  language,
  frame,
  subject,
  scene,
  passed,
  peek = false,
  onPassed,
  onClose,
}: {
  ui: UICopy;
  locale: string;
  language: string;
  /** 문장구조 하나 — 또는 subject(표현·문법 칸). */
  frame?: Frame;
  subject?: LessonSubject;
  /** 통화 등에서 들고 온 그 문장 — 설명 맨 위 카드(2026-11-01 사용자 "그 문장을 두고 단계 학습으로 이동해서 소재를 설명"). */
  scene?: LessonScene;
  passed: boolean;
  /** 작은 창으로(Logbank 블록·칩) — 설명만, 문제 풀기를 누르면 전체 화면. */
  peek?: boolean;
  onPassed?: (id: string) => void;
  onClose: () => void;
}) {
  const { isPremium } = usePremium();
  const tag = learningLanguageSpeechTag(language as LearningLanguageCode);
  const key = frame ? `f|${frame.id}` : subject!.key;
  const itemId = frame?.id ?? key;
  const stageOf = frame?.stage ?? subject?.stage ?? 1;
  // 예문 뜻을 앱 언어로(영어·한국어 밖 앱 언어는 서버가 옮긴 표 — 받으면 다시 그림).
  useAllStageGlosses(language, locale);
  const [step, setStep] = useState<LessonStep>("explain");
  const [lesson, setLesson] = useState<(Lesson & { title?: string }) | null | undefined>(undefined);
  /** 고정 수업(fixedLessons — 조각 대응 표·어순·흔한 실수·퀴즈 셋, 2026-11-02) — 있으면 설명·퀴즈가 이것으로. */
  const [fixed, setFixed] = useState<Fixed | null>(null);
  /** 문법 칸: 검사한 문법 한 장(server/grammarLesson.ts, 2026-11-03) — 있으면 설명·퀴즈·대화가 이것으로. */
  const [grammarPage, setGrammarPage] = useState<GrammarLesson | null>(null);
  const [pageExamples, setPageExamples] = useState<Example[] | null>(null);
  useEffect(() => {
    let alive = true;
    const url = frame
      ? apiUrl(`/api/curriculum/frame-lesson?lang=${encodeURIComponent(language)}&ui=${encodeURIComponent(locale)}&frame=${encodeURIComponent(frame.id)}`)
      : apiUrl(`/api/curriculum/item-lesson?lang=${encodeURIComponent(language)}&ui=${encodeURIComponent(locale)}&key=${encodeURIComponent(key)}`);
    const get = () =>
      fetch(url, { headers: entitlementHeaders(isPremium) })
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null)
        .then((body: { lesson?: (Lesson & { title?: string }) | null; fixed?: Fixed | null; grammar?: GrammarLesson | null } | null) => {
          if (alive && body?.fixed) setFixed(body.fixed);
          if (alive && body?.grammar) setGrammarPage(body.grammar);
          return body?.lesson ?? null;
        });
    // 영어 문법은 한국어 설명을 넣어 두었다(grammarBook) — 서버에 묻지 않는다.
    void loadGrammarPage(language, locale, key).catch(() => null).then((page) => {
      if (!alive) return;
      if (page) {
        setGrammarPage({ ...page, key, name: glossFor(grammarCard(language, key)!.name, locale), quiz: [], turns: [] });
        setPageExamples(page.examples.map(({ text, ko }) => ({ text, gloss: { en: text, ko } })));
        setLesson(null);
        return;
      }
    // 처음 만드는 틀은 모델이 한 번 실패할 수 있어 한 번만 다시 묻는다(만든 뒤엔 저장된 것이 바로 옴).
    void get()
      .then((first) => first ?? new Promise<Lesson | null>((resolve) => window.setTimeout(() => void get().then(resolve), 1500)))
      .then((lessonNow) => {
        if (alive) setLesson(lessonNow);
      });
    });
    return () => {
      alive = false;
    };
  }, [language, locale, frame, key, isPremium]);
  useEffect(() => () => stopTts(), []);
  // 앱을 나갔다 다시 켜면 이 문장구조 수업을 다시 연다(lib/resumeSpot.ts) — 닫으면 지움.
  useEffect(() => {
    if (!frame) return;
    noteSpot({ item: { language, stage: frame.stage, id: frame.id } });
    return () => noteSpot({ item: undefined });
  }, [language, frame]);

  // ② 퀴즈: 그 틀 열쇠로 세 문제(말하기 문제는 ③이 하니 뺌).
  const [seed] = useState(() => String(Date.now() % 1000));
  // 문제은행(curriculum/qbank.ts)에 그 틀 예문을 부탁 — 설명을 읽는 동안 오면 퀴즈가 설명에 없던 문장으로(2026-11-01).
  const [grown, setGrown] = useState(0);
  const onExplain = useRef(true);
  useEffect(() => {
    if (!wordQuizOpen(language)) return;
    void growBank(language, locale, [{ key, stage: stageOf }], (count) => {
      if (count && onExplain.current) setGrown((n) => n + 1);
    });
  }, [language, locale, key, stageOf]);
  useEffect(() => {
    onExplain.current = step === "explain";
  }, [step]);
  // 표현·문법 칸 예문: 그 소재 재료 중 내 줄 넷(소재 자리 칠함) — 문장구조는 틀 예문 넷.
  const shownExamples = useMemo<Example[]>(() => {
    if (frame) return frame.examples;
    if (pageExamples) return pageExamples;
    const found = quizSources(language, key)
      .filter((source) => source.who !== "them" && source.piece && (source.stage === 0 || source.stage <= stageOf + 1))
      .slice(0, 4)
      // 표현은 그 표현을 칠하고, 문법 칸은 칠하지 않는다(재료의 조각은 다른 문장구조 조각이라 엉뚱한 곳이 칠해짐).
      .map((source) => ({ text: source.text, gloss: source.gloss, slot: key.startsWith("e|") ? (pieceOf(source.text, key.slice(2)) ?? undefined) : undefined }));
    const card = found.length ? null : grammarCard(language, key);
    return card ? [{ text: card.example, gloss: { en: card.example } }] : found;
  }, [frame, language, key, stageOf, pageExamples]);
  // Quizbank와 같은 재료(연결 묶음 quiz-make): 넣어 둔 칸(까닭 붙은 고르기)·틀린 곳 문항.
  const prepared = usePrepared(language, locale);
  const [spotsReady, setSpotsReady] = useState(0);
  useEffect(() => {
    if (frame) return;
    let live = true;
    void loadSpots(language).then(() => live && setSpotsReady((n) => n + 1));
    return () => {
      live = false;
    };
  }, [language, frame]);
  const questions = useMemo<QuizQuestion[]>(() => {
    void grown;
    void spotsReady;
    // 표현·문법 칸도 설명 › 퀴즈 › 대화(2026-11-02 사용자 "기본 연습방식은 설명>문제>적용인데 다른 것들은…") — 표현은 상대 줄 예문도 재료로,
    // 한 문제만 만들어져도 냄(문제은행이 예문을 더하면 grown으로 다시 만듦). 못 만들면 예전처럼 설명 › 대화.
    if (!frame) {
      // 문법 한 장이 있으면 그 세 문제(그 문법만 묻도록 쓰고 검사한 것).
      const page = grammarPage?.quiz?.length ? fixedQuizQuestions(language, grammarPage.quiz, key) : [];
      const made = page.length ? page : lessonQuiz(language, key, { seed, stage: stageOf, later: new Set(shownExamples.map((example) => example.text)), them: key.startsWith("e|"), min: 1 });
      // 넣어 둔 칸이 있으면 Quizbank와 같은 문제가 먼저(고르기 · 틀린 곳 · 다른 문장 빈칸 — 까닭·해석 먼저 규칙 같음), 나머지는 위 문제로 채움.
      const item = prepared?.find((one) => one.key === key);
      if (item) {
        const asked = askedTexts(language, key);
        const one = turnFresh(item, 0, asked);
        const other = turnFresh(item, 1, [...asked, one.line]);
        const spots = spotsFor(language, key);
        const spot = spots.find((s) => !asked.includes(s.lines[0] ?? "")) ?? spots[0] ?? null;
        // Quizbank에서 방금 낸 문장·설명에서 보여 준 예문은 빼고(체감 점검 2026-11-27 easy-repeat·easy-copy — 수업 퀴즈 첫 문제가 설명 첫 예문·방금 푼 문제 그대로).
        const seenText = new Set([...asked, ...shownExamples.map((example) => example.text)]);
        const same = preparedLessonQuiz(one, spot, language, stageOf, other).filter((q) => !("text" in q && seenText.has(q.text)));
        const texts = new Set(same.map((q) => ("text" in q ? q.text : "")));
        const rest = made.filter((q) => q.kind !== "choose" && !("text" in q && texts.has(q.text)));
        if (same.length) return [...same, ...rest].slice(0, Math.max(3, same.length));
      }
      return made;
    }
    // 설명에서 보여 준 예문 넷은 뒤로 — 대본 줄·문제은행 예문이 있으면 그걸로(가상 사용자 2026-11-01 easy-copy).
    // 세 문제가 같은 답을 세 번 묻지 않게: 빈칸 쓰기 · 틀린 곳 고치기 · 낱말 순서, 문제마다 다른 문장(quiz.ts lessonQuiz, 2026-11-01 U25).
    const made = lessonQuiz(language, `f|${frame.id}`, { seed, stage: frame.stage, later: new Set(shownExamples.map((example) => example.text)) });
    // 고정 수업이 있으면 그 세 문제(쓰기 · 고르기 · 고치기)가 먼저, 모자라면 만든 문제로 채움.
    const set = fixed?.quiz?.length ? fixedQuizQuestions(language, fixed.quiz, `f|${frame.id}`) : [];
    return set.length >= 3 ? set : [...set, ...made].slice(0, Math.max(3, set.length));
  }, [language, frame, key, stageOf, seed, shownExamples, grown, fixed, grammarPage, prepared, spotsReady]);
  const [qIndex, setQIndex] = useState(0);
  // 퀴즈 아래 네이티브 교체 번호 — 문제가 바뀔 때 앞 광고가 60초 넘었으면 새것(문제 도중에는 안 바꿈, lib/ads.ts NATIVE_REFRESH_MS).
  const adRound = useNativeRefresh(`q${qIndex}`, step === "quiz");
  const [answered, setAnswered] = useState<Answer | null>(null);
  /** 수업 퀴즈 답(맞음) — 끝나면 퀴즈 기록(quizLog)에 한 번(모두 맞히면 익힘, 2026-11-01). */
  const quizRight = useRef<boolean[]>([]);

  // ③ 대화
  const turns: LessonTurn[] = useMemo(
    () =>
      grammarPage?.turns?.length
        ? grammarPage.turns
        : lesson?.turns?.length
        ? lesson.turns
        : frame
          ? fallbackTurns(frame, locale, language)
          : shownExamples.slice(1, 4).map((example) => ({ them: "", themGloss: "", me: example.text, meGloss: quizGloss(example.gloss, locale, language) ?? "" })),
    [grammarPage, lesson, frame, locale, language, shownExamples],
  );
  // Meaning line that would show the answer itself (app language = learning language, or an untranslated English gloss) → listen and say instead (RULES 11①, 2026-11-01 review).
  const turnGloss = (one: LessonTurn | undefined) => {
    if (!one?.meGloss || locale === language) return "";
    const plain = (text: string) => text.toLocaleLowerCase().replace(/[\p{P}\s]+/gu, "");
    return plain(one.meGloss) === plain(one.me) ? "" : one.meGloss;
  };
  const [tIndex, setTIndex] = useState(0);
  const [results, setResults] = useState<TalkResult[]>([]);
  const [listening, setListening] = useState(false);
  const [limited, setLimited] = useState(false);
  // 대화는 채팅 입력(사용자 2026-11-02 "3단계도 채팅으로" — 예전 마이크로 바로 듣기).
  const [draft, setDraft] = useState("");
  const sent = useRef(false);
  const [justPassed, setJustPassed] = useState(false);
  const turn = turns[tIndex];
  // 대화 단계는 학습 요소만 쓴다(2026-11-03 사용자 "해석을 보기 전에도 전체 문장을 다 타이핑해야 해 — 학습 요소만"):
  // 문장구조 = 틀의 고정 조각, 표현 = 그 표현, 문법 = 서버가 짚은 조각(itemLesson piece). 못 찾으면 예전처럼 문장 전체.
  const pieceOfTurn = (one: LessonTurn | undefined): string | null => {
    if (!one) return null;
    if (one.piece && one.me.includes(one.piece)) return one.piece;
    if (frame) return frame.core.find((core) => core && one.me.includes(core)) ?? null;
    if (key.startsWith("e|")) return pieceOf(one.me, key.slice(2));
    return null;
  };
  const piece = pieceOfTurn(turn);

  // 대화 차례가 바뀌면 상대 줄을 먼저 들려준다(쓰는 칸은 늘 열려 있음).
  useEffect(() => {
    if (step !== "talk" || !turn) return;
    if (turn.them) void playTts(turn.them, tag, SCRIPT_VOICES.them);
  }, [step, turn, tag, tIndex]);

  const finished = step === "done";
  // 대화 줄이 없는 수업(표현·문법 칸 예문이 모자랄 때)은 퀴즈가 끝이자 통과 기준 — 예전엔 빈 "대화" 단계에서 멈춤(2026-11-02 사용자 "아무것도 안 뜨는 것도").
  const [quizScore, setQuizScore] = useState<{ right: number; total: number } | null>(null);
  const passedNow = turns.length ? lessonPassed(results, turns.length) : Boolean(quizScore && quizScore.total > 0 && quizScore.right === quizScore.total);
  // Logbank 그날 결과 카드(이 폰에만, curriculum/dayLog.ts, 2026-11-01).
  // 연 때 — 끝날 때 걸린 시간을 Logbank 학습 시간으로(dayLog secs).
  const [openedAt] = useState(() => Date.now());
  const logged = useRef(false);
  useEffect(() => {
    if (!finished) return;
    markPracticed(language, itemId);
    const good = passedNow;
    if (!logged.current) {
      logged.current = true;
      noteDayResult(language, {
        kind: "lesson",
        item: itemId,
        key,
        startedAt: openedAt,
        title: frame?.pattern ?? lesson?.title ?? subject?.title ?? key.slice(2),
        right: turns.length ? results.filter((one) => one?.good).length : (quizScore?.right ?? 0),
        total: turns.length || (quizScore?.total ?? 0),
        passed: passedNow,
        said: results.map((one) => ({ text: one?.heard ?? "", good: Boolean(one?.good) })),
      });
    }
    if (sent.current || !good) return;
    sent.current = true;
    // 표현·문법 칸: 대화를 모두 맞히면 퀴즈 기록에 맞음(익힘 — 잊을 때 시험에 다시). 서버 통과 기록은 문장구조만.
    if (!frame) {
      noteQuizLog(language, key, true);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 수업이 끝난 순간 한 번(sent로 막음)
      setJustPassed(true);
      onPassed?.(key);
      return;
    }
    void fetch(apiUrl("/api/curriculum/scripts"), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...entitlementHeaders(isPremium) },
      body: JSON.stringify({ language, id: frame.id }),
    })
      .then((response) => {
        if (!response.ok) return;
        setJustPassed(true);
        onPassed?.(frame.id);
      })
      .catch(() => undefined);
  }, [finished, results, turns.length, language, frame, itemId, key, lesson, subject, isPremium, onPassed, openedAt, passedNow, quizScore]);

  const send = async () => {
    if (!turn || listening || !draft.trim()) return;
    stopTts();
    // 빈칸이면 줄에 넣어 대본처럼 낱말 대조(모델 없음) — 빈칸만 써도, 줄 전체를 써도 맞음.
    if (piece) {
      const filled = fillBlank(turn.me, piece, draft.trim());
      const good = typedMatches(turn.me, filled).matched || typedMatches(turn.me, draft.trim()).matched;
      setResults((current) => {
        const next = [...current];
        next[tIndex] = { heard: filled, practice: null, good, revealed: Boolean(current[tIndex]?.revealed) };
        return next;
      });
      setDraft("");
      void playTts(turn.me, tag, SCRIPT_VOICES.me);
      return;
    }
    setListening(true);
    const { heard, practice } = await typedLine(turn.me, draft, {
      targetLanguage: language as LearningLanguageCode,
      nativeLanguage: locale as LearningLanguageCode,
      isPremium,
      scriptId: itemId,
      mode: "recall",
      ...(turnGloss(turn) ? { meaning: turnGloss(turn) } : {}),
      ...(turn.them ? { before: turn.them } : {}),
      onLimit: () => setLimited(true),
    });
    setListening(false);
    setResults((current) => {
      const next = [...current];
      next[tIndex] = { heard, practice, good: Boolean(heard) && practice?.good === true, revealed: Boolean(current[tIndex]?.revealed) };
      return next;
    });
  };
  // 틀렸으면 다시 쓰기: 결과를 비우고 쓴 글은 남겨 고쳐 쓰게.
  const retry = () =>
    setResults((current) => {
      const next = [...current];
      if (current[tIndex]?.revealed) next[tIndex] = { heard: "", practice: null, good: false, revealed: true };
      else delete next[tIndex];
      return next;
    });
  const reveal = () =>
    setResults((current) => {
      const next = [...current];
      next[tIndex] = { heard: current[tIndex]?.heard ?? "", practice: current[tIndex]?.practice ?? null, good: current[tIndex]?.good ?? false, revealed: true };
      return next;
    });

  const steps: { id: Exclude<LessonStep, "done">; label: string }[] = [
    { id: "explain", label: ui.explanation },
    ...(questions.length ? [{ id: "quiz" as const, label: ui.quizTag }] : []),
    ...(turns.length ? [{ id: "talk" as const, label: ui.homeTabTalk }] : []),
  ];
  const at = finished ? steps.length : steps.findIndex((one) => one.id === step);
  const goNext = () => {
    const nextStep = steps[at + 1]?.id ?? "done";
    setStep(nextStep);
  };
  const result = results[tIndex];
  const ok = passedNow;
  const hideFrame = step === "quiz" || step === "talk";
  // "이름 말하기: 제 이름은 ___예요." → "이름 말하기" — 뒤쪽은 틀을 그대로 담고 있어 답이 된다.
  const meaningText = frame ? glossFor(frame.meaning, locale) : (lesson?.meaning ?? "");
  const meaningHead = meaningText.split(/[:：]/)[0]!.replace(/\s*[(（][^)）]*[)）]/g, "").trim();
  // 표현은 표현 그대로, 문법 칸은 서버가 옮긴 이름(없으면 부르는 쪽 이름). 퀴즈·대화 단계에서 뜻이 없으면 표현 이름은 숨김(답이라서).
  // 문법 칸 이름은 서버가 앱 언어로 옮긴 것(lesson.title) 먼저 — 데이터에 ko·en만 있어 다른 앱 언어는 영어로 나오던 것(2026-11-03 ar 확인).
  const frameGrammar = frame
    ? (frame.grammar ?? []).flatMap((index) => {
        const one = ladderFor(language)?.stages.find((row) => row.order === frame.stage)?.grammar[index];
        return one ? [{ key: `g|${frame.stage}:${index}`, name: glossFor(one.name, locale) }] : [];
      })
    : [];
  const titleText = frame?.pattern ?? (key.startsWith("e|") ? key.slice(2) : grammarPage?.name || lesson?.title || subject?.title || "");
  // 문법 칸 이름에 퀴즈·대화의 답이 그대로 든 경우(예: "A は B です" — 답 は): 그 단계에서는 답 자리를 가림(RULES 11①, 사용자 2026-11-24).
  const answersHere = useMemo(() => {
    const out = questions.flatMap((q) =>
      q.kind === "choose" ? [q.options[q.answer] ?? ""] : q.kind === "type" ? [q.answer] : q.kind === "spot" ? [q.want] : [],
    );
    for (const one of turns) {
      const piece = pieceOfTurn(one);
      if (piece) out.push(piece);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, turns]);
  const maskedTitle = (text: string) => maskAnswers(text, answersHere);
  // 닫기(✕·끝 화면 "닫기" 같음): 전면 광고 없음 — 수업은 어디서나 열려(openLesson) 닫으면 퀴즈·통화·채팅으로 돌아가는 도중이라. 끝 화면 네이티브만.
  const close = () => onClose();

  // 작은 창은 설명 단계만 — 문제 풀기로 넘어가면 같은 수업을 전체 화면으로.
  const small = peek && step === "explain";
  const Layer = small ? PeekLayer : FullScreenLayer;
  return (
    <Layer onClose={close}>
      <header className={`flex shrink-0 items-start gap-2 border-b border-line px-4 pb-3 ${small ? "pt-3" : "pt-[max(0.75rem,env(safe-area-inset-top))]"}`}>
        <div className="min-w-0 flex-1">
          {/* Quiz and talk steps hide the pattern (user, 2026-10-30: the title gave the answer away) — only what the pattern is for. */}
          <h2 dir="auto" className="text-body font-semibold text-ink">
            {/* 문법 칸은 늘 문법 이름(예: 현재완료) — 생성된 설명 첫 줄이 제목 자리에 통째로 올라가던 것(2026-11-03 사용자). */}
            {hideFrame && !key.startsWith("g|") ? meaningHead || (key.startsWith("e|") ? "" : titleText) : hideFrame ? maskedTitle(titleText) : titleText} {passed || justPassed ? <span className="text-caption text-good">✓</span> : null}
          </h2>
          {hideFrame || !meaningText || key.startsWith("g|") ? null : (
            <p dir="auto" className="mt-0.5 text-caption text-slate-400">
              {meaningText}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={close}
          aria-label={ui.billingClose}
          className="rounded-lg px-2 py-1 text-note text-slate-400 hover:bg-white/10"
        >
          ✕
        </button>
      </header>
      {/* Three steps: explanation → quiz → talk (2026-10-30, user). Tapping a past step goes back to it. */}
      <ol data-lesson-steps className={`${small ? "hidden" : "flex"} shrink-0 items-center gap-1.5 border-b border-line px-4 py-2`}>
        {steps.map((one, index) => (
          <li key={one.id} className="flex items-center gap-1.5">
            {index > 0 ? <span aria-hidden className="text-meta text-slate-600 rtl:rotate-180">›</span> : null}
            <button
              type="button"
              data-lesson-step={one.id}
              disabled={index > at}
              aria-current={index === at ? "step" : undefined}
              onClick={() => setStep(one.id)}
              className={`rounded-full px-3 py-1 text-caption ${index === at ? "font-semibold text-pick underline decoration-2 underline-offset-8" : index < at ? "border border-good/40 text-good" : "border border-line text-slate-500"}`}
            >
              {index < at ? "✓ " : ""}
              {one.label}
            </button>
          </li>
        ))}
      </ol>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {step === "explain" ? (
          <div data-lesson-explain className="flex flex-col gap-3">
            {scene ? <SceneCard scene={scene} piece={pieceIn(language, key, scene.line)} tag={tag} /> : null}
            {lesson === undefined ? (
              <div data-lesson-making role="status" className="flex flex-col gap-1.5">
                <p className="text-caption text-slate-400">{ui.lessonMaking}</p>
                {/* 만드는 데 몇 초 걸려서 차오르는 띠로(사용자 2026-11-20) — 다 되면 띠 대신 설명. */}
                <div className="h-1 overflow-hidden rounded-full bg-white/10">
                  <div className="making-bar h-full rounded-full bg-status-learned" />
                </div>
              </div>
            ) : null}
            {/* Structured explanation (2026-10-30, user): meaning → structure (each fixed part and what it does) → usage → examples. */}
            {grammarPage ? (
              <GrammarExplain page={grammarPage} ui={ui} language={language} />
            ) : !lesson?.meaning && !meaningText ? null : (
            <section data-lesson-meaning>
              <h3 className="text-meta font-semibold text-slate-400">{ui.aboutMeaning}</h3>
              <p dir="auto" className="mt-0.5 text-note text-ink">
                {lesson?.meaning || meaningText}
              </p>
            </section>
            )}
            {grammarPage ? null : fixed ? (
              <FixedExplain fixed={fixed} ui={ui} tag={tag} />
            ) : lesson?.parts?.length ? (
              <section data-lesson-parts>
                <h3 className="text-meta font-semibold text-slate-400">{ui.insightPattern}</h3>
                <ul className="mt-1 flex flex-col gap-1.5">
                  {/* In the order the parts appear in the pattern (the model sometimes lists the blank last). */}
                  {[...lesson.parts]
                    .sort((a, b) => partAt(frame?.pattern ?? "", a.piece) - partAt(frame?.pattern ?? "", b.piece))
                    .map((part, index) => (
                    <li key={index} className="flex items-baseline gap-2">
                      <span dir="auto" className={`shrink-0 rounded-lg px-1.5 py-0.5 text-chat ${part.piece.includes("___") ? "border border-dashed border-status-learned/60 text-status-learned" : "bg-white/10 text-ink"}`}>
                        {part.piece}
                      </span>
                      <span dir="auto" className="min-w-0 text-note text-slate-300">
                        {part.role}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : lesson?.explain?.length ? (
              <ul className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface-sunk px-3 py-2.5">
                {lesson.explain.map((line, index) => (
                  <li key={index} dir="auto" className="text-note text-slate-200">
                    {line}
                  </li>
                ))}
              </ul>
            ) : null}
            {/* 문장구조 수업에서 그 틀이 쓰는 문법 칸(📐, 누르면 문법 한 장 — 2026-11-03 문법과 문장구조 연결). */}
            {frame && frameGrammar.length ? (
              <section data-lesson-grammar className="flex flex-wrap gap-1.5">
                {frameGrammar.map((one) => (
                  <button key={one.key} type="button" onClick={() => openLesson({ language, key: one.key })} className="rounded-full border border-line px-3 py-1 text-caption text-slate-200 hover:bg-white/10">
                    📐 <bdi dir="auto">{one.name}</bdi>
                  </button>
                ))}
              </section>
            ) : null}
            {lesson?.usage && !fixed && !grammarPage ? (
              <section data-lesson-usage>
                <h3 className="text-meta font-semibold text-slate-400">{ui.aboutUsage}</h3>
                <p dir="auto" className="mt-0.5 text-note text-slate-200">
                  {lesson.usage}
                </p>
              </section>
            ) : null}
            <h3 className="-mb-1 text-meta font-semibold text-slate-400">{ui.example}</h3>
            <ul className="flex flex-col gap-2">
              {shownExamples.map((example, index) => (
                <li key={index} className="flex flex-wrap items-start gap-2 rounded-xl bg-white/[0.06] px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span dir="auto" className="block text-chat text-ink">
                      <ExampleMarks text={example.text} slot={example.slot} core={frame ? fixedPieces(frame.pattern, frame.core) : undefined} />
                    </span>
                    {/* No meaning line when it would just repeat the sentence (English learners with an untranslated app language). */}
                    {quizGloss(example.gloss, locale, language) ? (
                      <span dir="auto" className="mt-0.5 block text-meta text-slate-400">
                        {quizGloss(example.gloss, locale, language)}
                      </span>
                    ) : null}
                  </span>
                  <DictNotesToggle text={example.text} language={language} label={ui.dictionaryTitle} />
                  <TTSButton text={example.text} lang={tag} voice={SCRIPT_VOICES.me} className="shrink-0" />
                </li>
              ))}
            </ul>
            {wordQuizOpen(language) ? (
              <div className="flex items-center justify-end gap-2">
                <button type="button" data-lesson-next onClick={goNext} className="rounded-xl bg-act px-5 py-1.5 text-caption font-semibold text-white">
                  {ui.lessonToQuiz}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {step === "quiz" && questions[qIndex] ? (
          <div data-lesson-quiz>
            <p className="mb-1 text-meta tabular-nums text-slate-500">
              {qIndex + 1}/{questions.length}
            </p>
            <QuestionView
              key={qIndex}
              ui={ui}
              locale={locale}
              language={language}
              question={questions[qIndex]!}
              answered={answered}
              onAnswer={(value) => {
                if (answered) return;
                setAnswered(value);
                quizRight.current[qIndex] = value.correct && !value.skipped;
              }}
              bankKey={key}
              showExamples={false}
              // 수업 퀴즈는 답한 뒤 맞음/틀림을 보고 "다음"으로 넘어간다(가상 사용자 2026-11-01 — 쓰기 답이 표시 없이 넘어감).
              autoAdvance={false}
              onNext={() => {
                setAnswered(null);
                if (qIndex + 1 < questions.length) setQIndex(qIndex + 1);
                else {
                  const rights = quizRight.current.slice(0, questions.length);
                  if (rights.length) noteQuizLog(language, key, rights.length === questions.length && rights.every(Boolean));
                  setQuizScore({ right: rights.filter(Boolean).length, total: questions.length });
                  quizRight.current = [];
                  goNext();
                }
              }}
            />
            {/* 수업 퀴즈 아래 빈 공간에 네이티브 하나(사용자 2026-11-01 ‘수업 퀴즈 단계에도’) — 버튼과 띄우고, 키보드가 올라오면 숨김, 문제가 바뀔 때 60초 넘었으면 새 광고. */}
            <NativeAdSlot feedId="quiz-inline" slotKey={`lesson-${itemId}-${adRound}`} spaced />
          </div>
        ) : null}

        {step === "talk" && turn ? (
          <div data-lesson-talk className="flex flex-col gap-2">
            <p className="text-meta tabular-nums text-slate-500">
              {tIndex + 1}/{turns.length}
            </p>
            {turn.them ? (
              <div className="flex items-start gap-2 self-start rounded-2xl bg-white/10 px-3 py-2">
                <span className="min-w-0">
                  <span dir="auto" className="block text-chat text-slate-100">
                    {turn.them}
                  </span>
                  <span dir="auto" className="mt-0.5 block text-meta text-slate-400">
                    {turn.themGloss}
                  </span>
                </span>
                <TTSButton text={turn.them} lang={tag} voice={SCRIPT_VOICES.them} className="shrink-0" />
              </div>
            ) : null}
            <div className="flex flex-col gap-1 self-end rounded-2xl border border-amber-300/40 bg-amber-300/[0.06] px-3 py-2 sm:max-w-[85%]">
              {!turnGloss(turn) && !piece ? <TTSButton text={turn.me} lang={tag} voice={SCRIPT_VOICES.me} className="self-start" /> : !turnGloss(turn) ? null : (
              <p dir="auto" className="text-note text-slate-200">
                {ui.scriptWritePrompt.split("{line}").map((part, k) =>
                  k === 0 ? (
                    part
                  ) : (
                    <span key={k}>
                      <bdi dir="auto">{turnGloss(turn)}</bdi>
                      {part}
                    </span>
                  ),
                )}
              </p>
              )}
              {/* 빈칸 줄(학습 요소 자리만 비움) — 답하기 전에만. */}
              {piece && !result ? (
                <p dir="auto" data-lesson-blank className="text-chat text-ink">
                  {turn.me.split(piece)[0]}
                  <span className="mx-0.5 inline-block min-w-12 border-b border-status-learned/70 align-baseline">&nbsp;</span>
                  {turn.me.split(piece).slice(1).join(piece)}
                </p>
              ) : null}
              {result?.heard ? (
                <p dir="auto" className={`text-chat ${result.good ? "text-slate-100" : "text-bad line-through decoration-bad/60"}`}>
                  {result.heard}
                </p>
              ) : null}
              {result ? (
                result.good ? (
                  <LineGrade ui={ui} exact={false} unclear={[]} practice={result.practice} typed />
                ) : result.practice?.note ? (
                  <p className="text-note text-slate-200">{result.practice.note}</p>
                ) : null
              ) : null}
              {result?.revealed || result?.good || (result && !result.good) ? (
                <div className="flex items-start gap-2">
                  <p dir="auto" className="min-w-0 flex-1 text-chat text-emerald-200">→ {result?.practice?.better && !result.good ? result.practice.better : turn.me}</p>
                  <TTSButton text={turn.me} lang={tag} voice={SCRIPT_VOICES.me} className="shrink-0" />
                </div>
              ) : null}
              {limited ? <p className="text-caption text-warn">{ui.scriptLimit}</p> : null}
              {!limited ? (
                <div className="mt-1 flex flex-wrap justify-end gap-1.5">
                  {!result ? (
                    <button type="button" onClick={reveal} className="rounded-full border border-line px-3 py-1.5 text-caption text-slate-300 hover:bg-white/10">
                      {ui.scriptReveal}
                    </button>
                  ) : null}
                  {result && !result.good && result.heard && !result.revealed ? (
                    <button type="button" onClick={retry} className="rounded-full border border-line px-3 py-1.5 text-caption text-slate-200 hover:bg-white/10">
                      {ui.roleplayPracticeRetry}
                    </button>
                  ) : null}
                  {result && (result.good || result.heard || result.revealed) ? (
                    <button
                      type="button"
                      data-lesson-talk-next
                      onClick={() => {
                        setDraft("");
                        if (tIndex + 1 < turns.length) setTIndex(tIndex + 1);
                        else setStep("done");
                      }}
                      className="rounded-xl bg-act px-3 py-1.5 text-caption font-semibold text-white"
                    >
                      {ui.scriptNext}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
            {/* 채팅 입력칸(2026-11-02): 아직 안 보냈거나(답 보기 뒤 포함) 다시 쓰기를 눌렀을 때. Enter로 보냄. */}
            {/* 입력칸은 답하기 전에만 — 답 보기를 누른 뒤엔 닫아 정답을 베껴 쓰지 않게(2026-11-03 사용자). */}
            {!limited && !result ? (
              <form
                data-lesson-input
                onSubmit={(event) => {
                  event.preventDefault();
                  void send();
                }}
                className="mt-1 flex items-center gap-2"
              >
                <input
                  dir="auto"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  lang={tag}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  disabled={listening}
                  aria-label={ui.scriptWritePrompt.replace("{line}", turnGloss(turn) || ui.send)}
                  className="min-w-0 flex-1 rounded-full border border-line bg-white/5 px-4 py-2 text-chat text-ink outline-none focus:border-slate-400"
                />
                <button type="submit" data-lesson-send disabled={!draft.trim() || listening} className="rounded-xl bg-act px-4 py-2 text-caption font-semibold text-white disabled:opacity-50">
                  {listening ? "…" : ui.send}
                </button>
              </form>
            ) : null}
          </div>
        ) : null}

        {finished ? (
          <div data-lesson-done className="mt-4 flex flex-col items-center gap-3">
            <p className="text-note text-slate-200">{ok || justPassed ? `✓ ${ui.scriptPassed}` : ui.scriptDone}</p>
            <div className="flex gap-2">
              {!ok ? (
                <button
                  type="button"
                  onClick={() => {
                    setResults([]);
                    logged.current = false;
                    setTIndex(0);
                    if (turns.length) setStep("talk");
                    else {
                      setQIndex(0);
                      setQuizScore(null);
                      setStep(questions.length ? "quiz" : "explain");
                    }
                  }}
                  className="rounded-full border border-line px-4 py-1.5 text-caption text-slate-200 hover:bg-white/10"
                >
                  {ui.scriptRestart}
                </button>
              ) : null}
            </div>
            {/* 끝 화면 점수 아래 네이티브 하나(닫을 때 전면 없음 — 수업은 다른 흐름으로 돌아가는 도중) — 버튼과 한 줄 넘게 띄움. */}
            <NativeAdSlot feedId="results" slotKey={`lesson-end-${itemId}`} spaced />
          </div>
        ) : null}
      </div>
    </Layer>
  );
}

/** 수업 맨 위 "통화에서" 카드: 앞 튜터 줄 · 내가 한 말(지움) → 고친 문장(이 소재 칠함) · 🔊. 글 설명 없이 📞만. */
export function SceneCard({ scene, piece, tag }: { scene: LessonScene; piece: string | null; tag: string }) {
  const at = piece ? scene.line.indexOf(piece) : -1;
  return (
    <section data-lesson-scene className="flex flex-col gap-1 rounded-xl border border-status-learned/40 bg-status-learned/[0.06] px-3 py-2.5">
      <span aria-hidden className="text-caption">📞</span>
      {scene.before ? (
        <p dir="auto" className="text-meta text-slate-400">
          {scene.before}
        </p>
      ) : null}
      {scene.said && scene.said.trim() !== scene.line.trim() ? (
        <p className="text-note text-slate-500">
          <SaidWithMistakes said={scene.said} right={scene.line} />
        </p>
      ) : null}
      <div className="flex items-start gap-2">
        <p dir="auto" className="min-w-0 flex-1 text-chat text-ink">
          {at >= 0 && piece ? (
            <>
              {scene.line.slice(0, at)}
              <span className="rounded-lg bg-status-learned/25 px-0.5">{piece}</span>
              {scene.line.slice(at + piece.length)}
            </>
          ) : (
            scene.line
          )}
        </p>
        <TTSButton text={scene.line} lang={tag} voice={SCRIPT_VOICES.me} className="shrink-0" />
      </div>
      {scene.meaning ? (
        <p dir="auto" className="text-meta text-slate-400">
          {scene.meaning}
        </p>
      ) : null}
    </section>
  );
}

/**
 * 예문 칠하기 — 위 "구조"와 같은 모양으로(사용자 2026-11-28 "노란 밑줄이 do you have any 뒤쪽에 붙어 있어야 이게 뭔지 알 수 있잖아"):
 * 문장구조는 틀 글(빈칸 밖 "Do you have any", 예문에 없으면 핵심 조각 core)을 회색 칸, 빈칸에 들어간 말(slot — cookies)을 노란 점선 밑줄.
 * 표현 칸(core 없음)은 그 표현(slot)을 노랗게 칠한다.
 */
function fixedPieces(pattern: string, core: readonly string[]): string[] {
  const outside = pattern
    .split(/_{2,}|…/)
    .map((part) => part.replace(/[.?!。？！]+$/u, "").trim())
    .filter((part) => /\p{L}/u.test(part));
  return [...outside, ...core];
}

function ExampleMarks({ text, slot, core }: { text: string; slot?: string; core?: string[] }) {
  const hole = slot ? text.indexOf(slot) : -1;
  type Range = { from: number; to: number; kind: "fixed" | "slot" | "piece" };
  const ranges: Range[] = [];
  if (core) {
    if (slot && hole >= 0) ranges.push({ from: hole, to: hole + slot.length, kind: "slot" });
    // 긴 조각부터, 빈칸 자리와 겹치지 않고 앞서 고른 것과도 겹치지 않는 곳만.
    for (const piece of [...core].filter(Boolean).sort((x, y) => y.length - x.length)) {
      for (let at = text.indexOf(piece); at >= 0; at = text.indexOf(piece, at + piece.length)) {
        const end = at + piece.length;
        if (!ranges.some((one) => at < one.to && end > one.from)) ranges.push({ from: at, to: end, kind: "fixed" });
      }
    }
  } else if (slot && hole >= 0) {
    ranges.push({ from: hole, to: hole + slot.length, kind: "piece" });
  }
  if (!ranges.length) return <>{text}</>;
  ranges.sort((x, y) => x.from - y.from);
  const style = { fixed: "rounded-lg bg-white/10 px-0.5", slot: "border-b-2 border-dashed border-status-learned text-status-learned", piece: "rounded-lg bg-status-learned/25 px-0.5" } as const;
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  ranges.forEach(({ from, to, kind }, index) => {
    // 칠하는 조각의 앞뒤 빈칸은 칠하지 않는다.
    while (from < to && /\s/.test(text[from]!)) from += 1;
    while (to > from && /\s/.test(text[to - 1]!)) to -= 1;
    if (from >= to || from < cursor) return;
    parts.push(text.slice(cursor, from));
    parts.push(
      <span key={index} className={style[kind]}>
        {text.slice(from, to)}
      </span>,
    );
    cursor = to;
  });
  parts.push(text.slice(cursor));
  return <>{parts}</>;
}

