"use client";

import { useEffect, useRef, useState } from "react";
import { QuestionView, type Answer } from "@/components/studyMap/QuizPlayer";
import { NativeAdSlot, useNativeRefresh } from "@/components/NativeAdSlot";
import type { UICopy } from "@/lib/copy";
import type { QuizQuestion } from "@/lib/curriculum/quiz";
import { stopTts } from "@/lib/ttsPlayer";
import { TODAY_GOAL } from "@/lib/curriculum/todayCards";
import { quizShapeOf } from "@/lib/curriculum/missKind";
import { segmentWords } from "@/lib/wordSegments";

/**
 * 칸 안에서 바로 푸는 퀴즈(2026-10-30 사용자 "아예 퀴즈 화면을 보여 줘서 클릭을 유도하고 풀면 다음 문제로 — 설명이나 옵션은 그 내부에"):
 * 버튼·이름·이유 줄 없이 첫 문제가 바로 보이고, 답하면 다음 문제, 묶음이 끝나면 make()로 다음 묶음을 받아 이어 간다.
 * 결과는 문제마다 바로 onResult(부르는 쪽이 기록·다시 볼 것에 넣음). make()가 null이면 onEmpty를 그린다.
 */
export type QuizBatch = { questions: QuizQuestion[]; keys: string[] };

/** 한 판 = 답한 문제 수(오늘의 목표와 같음). 넘기면 끝 화면(renderEnd), 이어서 하기를 누르면 다음 문제부터 새 판. */
export type QuizRoundEnd = {
  /** 이 판에서 답한 수·맞힌 수. */
  total: number;
  right: number;
  /** 틀린 소재 열쇠(겹치면 한 번). */
  missed: string[];
  onContinue: () => void;
};
type RoundAnswer = { correct: boolean; missed: string[] };

export function InlineQuiz({
  ui,
  locale,
  language,
  resetKey,
  make,
  retryKey,
  onResult,
  onParts,
  empty,
  explainLink = false,
  dictDoor = false,
  adKey,
  renderEnd,
  round = TODAY_GOAL,
  plain = false,
  head,
}: {
  ui: UICopy;
  locale: string;
  language: string;
  /** 바뀌면(탭·방식·학습 언어) 새 묶음부터. */
  resetKey: string;
  make: () => QuizBatch | null;
  /** Changes when the material behind make() arrives (e.g. word cards): an empty quiz tries make() again. */
  retryKey?: string;
  onResult: (result: { key: string; correct: boolean; skipped: boolean; shape?: "c" | "t"; miss?: string; seen?: boolean }) => void;
  /** 복합 문제(소재 여럿)의 결과를 한 번에 — 없으면 소재마다 onResult. */
  onParts?: (parts: { key: string; correct: boolean; seen?: boolean; shape?: "c" | "t" }[]) => void;
  empty: React.ReactNode;
  /** 틀리면 "설명"으로 Stagebank 그 소재 수업(다시 보기 탭). */
  explainLink?: boolean;
  /** 답한 뒤 사전 문(개편 Quizbank, QuestionView dictDoor). */
  dictDoor?: boolean;
  /** 있으면 문제 아래 네이티브 광고 하나(문제가 바뀔 때 60초 넘었으면 새 광고). */
  adKey?: string;
  /** 한 판의 문제 수 — 이만큼 풀면 끝 화면. */
  round?: number;
  /** 단어·문법 퀴즈가 아닌 문제(시험) — 문제은행 셈·낸 문장 기억 없이, 맞혀도 저절로 안 넘어감. */
  plain?: boolean;
  /** 있으면 한 판(round)마다 끝 화면. */
  renderEnd?: (end: QuizRoundEnd) => React.ReactNode;
  /** 문제 위 줄(난이도·오늘 수) — 끝 화면에서는 뺀다. */
  head?: React.ReactNode;
}) {
  const [batch, setBatch] = useState<QuizBatch | null>(null);
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState<Answer | null>(null);
  // 묶음마다 번호 — 다음 묶음 첫 문제가 같은 열쇠여도 고른 답이 남지 않게.
  const [serial, setSerial] = useState(0);
  // 이번 판에서 답한 것과 끝 화면.
  const [answers, setAnswers] = useState<RoundAnswer[]>([]);
  const [ended, setEnded] = useState(false);
  // 문제 아래 네이티브 교체 번호 — 문제가 바뀔 때 앞 광고가 60초 넘었으면 새것(문제 도중에는 안 바꿈).
  const adRound = useNativeRefresh(`${serial}-${index}`);
  const makeRef = useRef(make);
  useEffect(() => {
    makeRef.current = make;
  });
  useEffect(() => {
    // 탭·방식이 바뀌면 그 모양의 새 묶음부터(effect 안에서 한 번 — 칸이 펼쳐질 때도).
    setBatch(makeRef.current());
    setIndex(0);
    setAnswered(null);
    setSerial((n) => n + 1);
    setAnswers([]);
    setEnded(false);
  }, [resetKey]);
  // 재료(낱말 카드 등)가 늦게 오면 첫 make()가 비어 "오늘 끝"에 머문다(2026-10-31) — 비어 있을 때만 다시.
  const emptyRef = useRef(true);
  useEffect(() => {
    emptyRef.current = !batch?.questions.length;
  });
  // 처음 그릴 때는 위 resetKey 효과가 이미 make()를 불렀다 — 여기서 또 부르면 그 묶음을 덮는다(오늘 카드가 맡긴 열쇠 묶음이 사라짐, 2026-11-07).
  const firstRetry = useRef(true);
  useEffect(() => {
    if (firstRetry.current) {
      firstRetry.current = false;
      return;
    }
    if (retryKey === undefined || !emptyRef.current) return;
    const made = makeRef.current();
    if (!made?.questions.length) return;
    setBatch(made);
    setIndex(0);
    setAnswered(null);
    setSerial((n) => n + 1);
  }, [retryKey]);
  useEffect(() => () => stopTts(), []);

  const question = batch?.questions[index];
  if (!batch || !question) return <>{head}{empty}</>;
  const advance = () => {
    setAnswered(null);
    if (index + 1 < batch.questions.length) {
      setIndex(index + 1);
      return;
    }
    setBatch(makeRef.current());
    setIndex(0);
    setSerial((n) => n + 1);
  };
  if (ended && renderEnd)
    return (
      <>
        {/* eslint-disable-next-line react-hooks/refs -- onContinue는 누를 때만 불린다(그때 다음 묶음을 만든다) */}
        {renderEnd({
          total: answers.length,
          right: answers.filter((one) => one.correct).length,
          missed: [...new Set(answers.flatMap((one) => one.missed))],
          onContinue: () => {
            setAnswers([]);
            setEnded(false);
            advance();
          },
        })}
      </>
    );
  const next = () => {
    if (renderEnd && answers.length >= round) setEnded(true);
    else advance();
  };
  return (
    <>
    {head}
    <div data-inline-quiz className="mt-1">
      <QuestionView
        key={`${serial}-${index}`}
        ui={ui}
        locale={locale}
        language={language}
        question={question}
        answered={answered}
        onAnswer={(value) => {
          if (answered) return;
          setAnswered(value);
          const key = batch.keys[index] ?? "";
          const missed = value.parts?.length ? value.parts.filter((part) => !part.seen && !part.correct).map((part) => part.key) : value.correct || !key ? [] : [key];
          setAnswers((now) => [...now, { correct: value.correct, missed }]);
          // 복합 문제는 소재(열쇠)마다 따로 기록(curriculum/multiQuiz.ts).
          if (value.parts?.length) {
            if (onParts) onParts(value.parts);
            else for (const part of value.parts) if (!part.seen) onResult({ key: part.key, correct: part.correct, skipped: false });
          }
          else onResult({ key: batch.keys[index] ?? "", correct: value.correct, skipped: Boolean(value.skipped), seen: question.kind === "meaning" && Boolean(question.picture), ...quizShapeOf(question, value, (text) => segmentWords(text, language)) });
        }}
        onNext={next}
        bankKey={plain ? undefined : batch.keys[index]}
        autoAdvance={!plain}
        explainLink={explainLink}
        dictDoor={dictDoor}
      />
      {/* 퀴즈 문제 아래 빈 공간에 네이티브 하나 — 입력칸·버튼과 한 줄 넘게 띄우고, 키보드가 올라오면 숨김, 문제가 바뀔 때 60초 넘었으면 새 광고. */}
      {adKey ? <NativeAdSlot feedId="quiz-inline" slotKey={`${adKey}-${adRound}`} spaced /> : null}
    </div>
    </>
  );
}
