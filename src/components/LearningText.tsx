"use client";

import { useLearningLanguageOptional } from "@/contexts/LearningLanguageContext";
import { DEFAULT_LEARNING_LANGUAGE_CODE, learningLanguageTextDir } from "@/lib/learningLanguages";
import { tokenDiffMarks } from "@/lib/textDiff";
import { isWordToken, tokenize } from "@/lib/textTokens";

const MARKS = {
  default: {
    error: "bg-rose-500/15 font-semibold text-rose-700 underline decoration-2 decoration-rose-500 underline-offset-2",
    added: "bg-neutral-200 font-semibold text-neutral-900 underline decoration-2 decoration-neutral-600 underline-offset-2",
    gap: "mx-0.5 inline-flex items-center rounded-sm border border-dashed border-rose-400 bg-rose-50 px-1 py-0.5 text-[11px] font-semibold leading-none text-rose-700",
  },
  onDark: {
    error: "bg-rose-400/35 font-semibold text-rose-100 underline decoration-2 decoration-rose-300 underline-offset-2",
    added: "bg-white/20 font-semibold text-white underline decoration-2 decoration-white underline-offset-2",
    gap: "mx-0.5 inline-flex items-center rounded-sm border border-dashed border-rose-200/80 bg-rose-400/20 px-1 py-0.5 text-[11px] font-semibold leading-none text-rose-100",
  },
};

/** 학습 언어 글 — 쓰는 방향과 번역 금지 표시. diff를 주면 고친 곳에 표시한다. */
export function LearningText({ text, className = "", tone = "default", diff }: { text: string; className?: string; tone?: "default" | "onDark"; diff?: { original: string; corrected: string; side: "original" | "corrected" } }) {
  const learning = useLearningLanguageOptional();
  const language = learning?.targetLanguage ?? DEFAULT_LEARNING_LANGUAGE_CODE;
  return (
    <span translate="no" dir={learningLanguageTextDir(language)} className={`block whitespace-pre-wrap ${className}`}>
      {diff ? <Marked text={text} tone={tone} diff={diff} /> : text}
    </span>
  );
}

function Marked({ text, tone, diff }: { text: string; tone: "default" | "onDark"; diff: { original: string; corrected: string; side: "original" | "corrected" } }) {
  const tokens = tokenize(text);
  // 고친 곳은 글자 위치로 낱말에 맞춘다(한·중·일은 글자 단위로 비교해 순번이 어긋남, textDiff.tokenDiffMarks).
  const { marks, gapsAfter } = tokenDiffMarks(tokens, diff.original, diff.corrected, diff.side);
  const style = MARKS[tone];
  const gap = (index: number) => {
    const hint = diff.side === "original" ? gapsAfter.get(index) : undefined;
    return hint ? <span className={style.gap}>+{hint}</span> : null;
  };
  return (
    <>
      {gap(-1)}
      {tokens.map((token, index) => {
        const mark = isWordToken(token) ? marks.get(index) : undefined;
        return (
          <span key={index}>
            <span className={mark ? style[mark] : undefined}>{token}</span>
            {gap(index)}
          </span>
        );
      })}
    </>
  );
}
