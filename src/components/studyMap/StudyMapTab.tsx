"use client";

import { TabTitle } from "@/components/TabIcons";
import { saveLettersFirst } from "@/lib/curriculum/lettersFirst";
import { useEffect, useRef, useState } from "react";
import { usePremium } from "@/contexts/PremiumContext";
import { apiUrl } from "@/lib/apiBase";
import { entitlementHeaders } from "@/lib/billing/billingService";
import type { UICopy } from "@/lib/copy";
import { fetchStudyMap } from "@/lib/studyMapClient";
import { NotebookSection, type StudyView } from "@/components/notes/NotebookSection";
import { FirstCheck } from "@/components/studyMap/FirstCheck";
import { startStageOf } from "@/lib/curriculum/firstCheck";
import { AccountCard } from "@/components/account/AccountCard";
import { saveFillCheck } from "@/lib/curriculum/fillCheck";

/** Scripted English sample. The correction starts at four seconds in the audio. */
function TutorDemo({ ui }: { ui: UICopy }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [showSample, setShowSample] = useState(false);
  const [showCorrection, setShowCorrection] = useState(false);

  function play() {
    const player = audio.current;
    setShowSample(true);
    setShowCorrection(false);
    if (!player) {
      setShowCorrection(true);
      return;
    }
    player.currentTime = 0;
    void player.play().catch(() => setShowCorrection(true));
  }

  return (
    <section className="rounded-2xl border border-sky-300/25 bg-sky-950/40 p-4">
      <p className="mb-2 text-sm text-sky-200">{ui.tutorDemoSample}</p>
      <button
        type="button"
        onClick={play}
        className="min-h-12 w-full rounded-xl bg-sky-200 px-4 py-3 font-semibold text-slate-950 hover:bg-sky-100"
      >
        ▶ {ui.tutorDemoPlay}
      </button>
      <audio
        ref={audio}
        src="/audio/tutor-demo-en.mp3"
        preload="none"
        controls={showSample}
        className={showSample ? "mt-3 w-full" : "hidden"}
        onError={() => setShowCorrection(true)}
        onTimeUpdate={(event) => {
          if (event.currentTarget.currentTime >= 4) setShowCorrection(true);
        }}
      />
      {showSample ? (
        <div className="mt-4 space-y-2" aria-live="polite">
          <p lang="en" dir="ltr" className="rounded-xl bg-white/10 px-3 py-2 text-white">
            She go to school every day.
          </p>
          {showCorrection ? (
            <div className="rounded-xl border border-sky-300/25 px-3 py-2">
              <p lang="en" dir="ltr" className="text-white">
                She <strong className="text-sky-200">goes</strong> to school every day.
              </p>
              <p className="mt-1 text-sm text-slate-300">{ui.tutorDemoExplanation}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

type StageRef = { id: string; order: number };

/**
 * 홈 탭(view="home" — 머리에 계정 카드)과 기록 탭(view="log"). 본문은 NotebookSection.
 * 학습 언어로 처음 열면(서버에 단계가 없음) 어느 쪽이든 첫 측정(FirstCheck) → 결과 단계를 서버에(POST /api/learner/self-check), 건너뛰면 1단계.
 * 옛 지도 기록(api/curriculum)이 있는 사람도 시작한 것으로 본다.
 */
export function StudyMapTab({ ui, locale, targetLanguage, view }: { ui: UICopy; locale: string; targetLanguage: string; view: StudyView }) {
  const { isPremium } = usePremium();
  const [hasMap, setHasMap] = useState<boolean | null>(null);
  const [chosenStage, setChosenStage] = useState<string | null | undefined>(undefined);
  const [stages, setStages] = useState<StageRef[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchStudyMap(targetLanguage, isPremium).then((result) => {
      if (!cancelled) setHasMap(result.ok && Boolean(result.record.map));
    });
    void fetch(apiUrl(`/api/learner/self-check?lang=${encodeURIComponent(targetLanguage)}`), { headers: entitlementHeaders(isPremium) })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { selfCheck?: { stage?: string } | null } | null) => {
        if (!cancelled) setChosenStage(data?.selfCheck?.stage ?? null);
      })
      .catch(() => {
        if (!cancelled) setChosenStage(null);
      });
    void fetch(apiUrl(`/api/curriculum/stages?lang=${encodeURIComponent(targetLanguage)}&ui=${encodeURIComponent(locale)}`), { headers: entitlementHeaders(isPremium) })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { stages?: StageRef[] | null } | null) => {
        if (!cancelled) setStages(body?.stages ?? []);
      })
      .catch(() => {
        if (!cancelled) setStages([]);
      });
    return () => {
      cancelled = true;
    };
  }, [targetLanguage, locale, isPremium]);

  const loading = hasMap === null || chosenStage === undefined || stages === null;
  const started = Boolean(hasMap || chosenStage);
  const idOf = (order: number) => {
    const sorted = [...(stages ?? [])].sort((a, b) => a.order - b.order);
    return (sorted.find((entry) => entry.order === order) ?? sorted[0])?.id ?? null;
  };
  const start = async (order: number) => {
    const id = idOf(order);
    if (!id || saving) return;
    setSaving(true);
    setFailed(false);
    const ok = await fetch(apiUrl("/api/learner/self-check"), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...entitlementHeaders(isPremium) },
      body: JSON.stringify({ language: targetLanguage, stage: id }),
    })
      .then((response) => response.ok)
      .catch(() => false);
    setSaving(false);
    if (ok) setChosenStage(id);
    else setFailed(true);
  };

  return (
    <div className="tb-panel flex h-full min-h-0 flex-col overflow-hidden rounded-2xl">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
        <TabTitle tab={view === "home" ? "map" : "log"} label={view === "home" ? ui.homeTabProfile : ui.fillRecords} />
        {view === "home" ? <AccountCard ui={ui} locale={locale} compact /> : null}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {loading ? (
          <p className="text-sm text-slate-400">{ui.loading}</p>
        ) : started ? (
          <div className="mx-auto max-w-2xl">
            <NotebookSection ui={ui} locale={locale} language={targetLanguage} isPremium={isPremium} view={view} />
          </div>
        ) : (
          <div className="mx-auto flex max-w-md flex-col gap-4">
            {targetLanguage === "en" ? <TutorDemo ui={ui} /> : null}
            <FirstCheck
              ui={ui}
              locale={locale}
              language={targetLanguage}
              onSkip={() => void start(1)}
              onDone={(result) => {
                if (result.letters) {
                  saveLettersFirst(targetLanguage, true);
                  saveFillCheck(targetLanguage, "letters");
                }
                void start(startStageOf(result));
              }}
            />
            {failed ? <p className="text-sm text-rose-300">{ui.mapFailed}</p> : null}
          </div>
        )}
      </div>
    </div>
  );
}
