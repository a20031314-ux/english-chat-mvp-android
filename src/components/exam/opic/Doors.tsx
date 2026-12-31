"use client";

import { useEffect, useRef, useState } from "react";
import { PlayMine } from "@/components/exam/opic/Result";
import type { UICopy } from "@/lib/copy";
import { showRewardedForOpic } from "@/lib/ads";
import { isAnswered } from "@/lib/exam/opic/analysis";
import type { OpicAccess } from "@/lib/exam/opic/access";
import type { Attempt } from "@/lib/exam/opic/store";
import { adsAvailable } from "@/lib/platform";

/**
 * 분석을 받는 문 — 무료(AdDoor)와 이번 달 몫을 다 쓴 유료(UsedUp).
 * 광고는 저절로 뜨지 않는다: 몇 편에 무엇을 받는지 먼저 보이고, 한 편마다 눌러야 한다. 몫은 AdMob이 서버에 알린 뒤에 생긴다.
 * 보상형 광고가 없는 웹·iOS에서는 광고 버튼이 없고 스크립트 공부와 요금제만 있다.
 */

const mainButton = "min-h-12 rounded-full bg-platinum px-5 text-chat font-semibold text-canvas hover:bg-platinum-hover disabled:opacity-60";
const sideButton = "min-h-12 rounded-full border border-line px-5 text-chat font-semibold text-ink hover:bg-white/5";

type AdState = null | "playing" | "checking" | "late" | "failed";

/** 광고 확인은 보통 몇 초 — 이만큼 물어보고도 안 오면 다시 묻는 버튼을 보인다. */
const CHECKS_MS = [1500, 2000, 2000, 3000, 4000, 5000];

export function AdDoor({ ui, attempt, access, work, onAccess, onAnalyze, onStudy, onPlans }: { ui: UICopy; attempt: Attempt; access: OpicAccess | null; work: null | "busy" | "failed" | "limit" | "paid" | "quiet"; onAccess: () => Promise<OpicAccess | null>; onAnalyze: () => void; onStudy: () => void; onPlans: () => void }) {
  const [ad, setAd] = useState<AdState>(null);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);
  const only = attempt.answers.length === 1 ? attempt.answers[0]! : null;
  const offer = only && access?.ads && adsAvailable() ? access.ads : null;
  const quiet = work === "quiet" || Boolean(only?.heard && !isAnswered(only.heard));
  // 이미 몫을 써서 받아쓴 답이면 남은 단계만 한다.
  const ready = Boolean(only && (only.heard?.ticket || (access && !access.paid && access.left > 0)));
  const busy = work === "busy" || ad === "playing" || ad === "checking";
  const seen = (one: OpicAccess | null) => (one?.ads ? one.left * one.ads.need + one.ads.watched : 0);

  const check = async (before: number) => {
    setAd("checking");
    for (const wait of CHECKS_MS) {
      await new Promise((resolve) => window.setTimeout(resolve, wait));
      if (gone.current) return;
      const now = await onAccess();
      if (seen(now) > before) return setAd(null);
    }
    if (!gone.current) setAd("late");
  };
  const before = useRef(0);
  const watch = async () => {
    if (!offer) return;
    before.current = seen(access);
    setAd("playing");
    const result = await showRewardedForOpic(offer.token);
    if (gone.current) return;
    if (result === "shown") await check(before.current);
    else setAd(result === "closed" ? null : "failed");
  };

  const status =
    work === "busy" ? ui.opicAnalyzing
    : work === "failed" ? ui.opicFailed
    : work === "limit" ? ui.opicLimit
    : quiet ? ui.opicNone
    : ad === "checking" ? ui.adRewardWaiting
    : ad === "late" ? ui.opicAdLate
    : ad === "failed" ? ui.adRewardFailed
    : null;
  return (
    <>
      {only ? (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <p lang="en" dir="ltr" className="text-body leading-relaxed text-slate-200">{only.question.text}</p>
          {only.recording ? <div><PlayMine ui={ui} recording={only.recording} /></div> : null}
        </section>
      ) : null}
      {/* 말하지 않은 답에는 광고를 권하지 않는다. */}
      {only?.recording && !quiet && (ready || offer) ? (
        <section data-opic-door className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          {ready ? (
            <button type="button" data-opic-analyze disabled={busy || work === "limit"} onClick={onAnalyze} className={mainButton}>{work === "failed" ? ui.opicRetry : ui.opicAnalyze}</button>
          ) : offer && (offer.more || offer.watched > 0) ? (
            <>
              <h2 className="text-chat font-semibold text-ink">{ui.opicAdOffer.replace("{n}", String(offer.need))}</h2>
              {ad === "late" ? (
                <button type="button" data-opic-ad-check onClick={() => void check(before.current)} className={mainButton}>{ui.opicRetry}</button>
              ) : (
                <button type="button" data-opic-ad disabled={busy} onClick={() => void watch()} className={mainButton}>
                  {ui.opicAdWatch.replace("{n}", String(offer.watched + 1)).replace("{m}", String(offer.need))}
                </button>
              )}
            </>
          ) : (
            <p className="text-body text-slate-200">{ui.opicLimit}</p>
          )}
          {status ? <p role="status" data-opic-work={work ?? ad} className={`text-body text-slate-200 ${busy ? "animate-pulse motion-reduce:animate-none" : ""}`}>{status}</p> : null}
        </section>
      ) : status ? (
        <p role="status" data-opic-work={work ?? ad} className="text-body text-slate-200">{status}</p>
      ) : null}
      <button type="button" data-opic-study onClick={onStudy} className={sideButton}>{ui.examStudy}</button>
      <button type="button" data-opic-plans onClick={onPlans} className={sideButton}>{ui.opicPlans}</button>
    </>
  );
}

export function UsedUp({ ui, left, onPlans }: { ui: UICopy; left: number; onPlans: () => void }) {
  return (
    <>
      <p data-opic-used className="text-chat text-ink">{ui.opicLeft.replace("{n}", String(left))}</p>
      <button type="button" data-opic-plans onClick={onPlans} className={mainButton}>{ui.opicPlans}</button>
    </>
  );
}
