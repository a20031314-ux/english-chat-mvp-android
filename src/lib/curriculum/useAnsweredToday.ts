"use client";

import { useEffect, useMemo, useState } from "react";
import { dayOfSeconds } from "@/lib/curriculum/checkState";
import { LEDGER_EVENT, readLedger } from "@/lib/curriculum/logLedger";
import { answeredToday } from "@/lib/curriculum/todayCards";

/** 오늘 퀴즈로 답한 서로 다른 열쇠 수 — 홈 퀴즈 칸과 퀴즈 화면의 n/10. 자정을 넘기면 그 시각의 오늘로 다시 센다. */
export function useAnsweredToday(language: string): number {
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
    // eslint-disable-next-line react-hooks/purity -- 장부가 바뀔 때(tick) 그 시각의 오늘로 센다
    const today = dayOfSeconds(Math.floor(Date.now() / 1000));
    return answeredToday(readLedger(language), today, (t) => dayOfSeconds(t));
  }, [language, tick]);
}
