"use client";

import { useEffect, useMemo, useState } from "react";
import { checkStates } from "@/lib/curriculum/checkState";
import { emptyCircle, type Circle } from "@/lib/curriculum/circle";
import { homeFlipWords } from "@/lib/curriculum/homeFlip";
import { LEDGER_EVENT, readLedger } from "@/lib/curriculum/logLedger";
import { loadBank, stageCuts, wordKey, type BankWord } from "@/lib/curriculum/vocabBank";
import { oftenUsed } from "@/lib/curriculum/wordUse";

/** 홈 "넘겨 보기" 한 판의 낱말 — 퀴즈가 걷는 구간(homeFlip.ts). 알아요·자주 쓴 말은 뺀다. */
export function useHomeFlipWords(language: string, stage: number): string[] {
  const [words, setWords] = useState<readonly BankWord[]>([]);
  useEffect(() => {
    let live = true;
    void loadBank(language).then((list) => {
      if (live) setWords(list ?? []);
    });
    return () => {
      live = false;
    };
  }, [language]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick((n) => n + 1);
    window.addEventListener(LEDGER_EVENT, on);
    return () => window.removeEventListener(LEDGER_EVENT, on);
  }, []);
  return useMemo(() => {
    void tick;
    if (!words.length) return [];
    let circle = emptyCircle();
    try {
      const raw = JSON.parse(localStorage.getItem(`quizCircle.v1.${language}`) ?? "null") as Circle | null;
      if (raw && typeof raw.size === "number" && raw.items && typeof raw.items === "object") circle = raw;
    } catch {
      // 이 폰에 없으면 처음부터.
    }
    const ledger = readLedger(language);
    const states = checkStates(ledger);
    return homeFlipWords({
      ranked: words.map((one) => wordKey(one.w)),
      circle,
      stage,
      cuts: stageCuts(language),
      known: (key) => states.get(key)?.level === "known",
      skip: new Set(oftenUsed(ledger, 8).map((one) => one.key)),
    });
  }, [words, language, stage, tick]);
}
