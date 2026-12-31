"use client";

import { TabTitle } from "@/components/TabIcons";
import { saveLettersFirst } from "@/lib/curriculum/lettersFirst";
import { useEffect, useState } from "react";
import { usePremium } from "@/contexts/PremiumContext";
import { useIdentity } from "@/lib/billing/useIdentity";
import { apiUrl } from "@/lib/apiBase";
import { entitlementHeaders } from "@/lib/billing/billingService";
import type { UICopy } from "@/lib/copy";
import { fetchStudyMap } from "@/lib/studyMapClient";
import { LoadAgain, NotebookSection, type StudyView } from "@/components/notes/NotebookSection";
import { FirstCheck } from "@/components/studyMap/FirstCheck";
import { startStageOf } from "@/lib/curriculum/firstCheck";
import { saveFillCheck } from "@/lib/curriculum/fillCheck";

type StageRef = { id: string; order: number };

/**
 * 홈 탭(view="home")과 기록 탭(view="log") — 시험이 없는 학습 언어에만(lib/exams.ts wordQuizOpen). 본문은 NotebookSection.
 * 학습 언어로 처음 열면(서버에 단계가 없음) 어느 쪽이든 첫 측정(FirstCheck) → 결과 단계를 서버에(POST /api/learner/self-check), 건너뛰면 1단계.
 * 옛 지도 기록(api/curriculum)이 있는 사람도 시작한 것으로 본다.
 * 사용자가 정해지기 전에는 묻지 않고(useIdentity), 단계를 못 읽었으면 첫 측정 대신 [다시 시도] — 배우던 사람의 단계를 덮지 않게.
 */
export function StudyMapTab({ ui, locale, targetLanguage, view }: { ui: UICopy; locale: string; targetLanguage: string; view: StudyView }) {
  const { isPremium } = usePremium();
  const [hasMap, setHasMap] = useState<boolean | null>(null);
  const [chosenStage, setChosenStage] = useState<string | null | undefined>(undefined);
  const [stages, setStages] = useState<StageRef[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [unread, setUnread] = useState(false);
  const [tries, setTries] = useState(0);
  const identity = useIdentity();

  useEffect(() => {
    if (!identity) return;
    let cancelled = false;
    const miss = () => {
      if (!cancelled) setUnread(true);
    };
    void fetchStudyMap(targetLanguage, isPremium).then((result) => {
      if (!result.ok && result.error !== "identity") return miss();
      if (!cancelled) setHasMap(result.ok && Boolean(result.record.map));
    });
    void fetch(apiUrl(`/api/learner/self-check?lang=${encodeURIComponent(targetLanguage)}`), { headers: entitlementHeaders(isPremium) })
      .then((response) => {
        // 401 = 로그인하지 않은 웹(기록이 없음). 그 밖의 실패는 기록이 있는지 모르는 것.
        if (!response.ok && response.status !== 401) throw new Error(`self-check ${response.status}`);
        return response.ok ? response.json() : null;
      })
      .then((data: { selfCheck?: { stage?: string } | null } | null) => {
        if (!cancelled) setChosenStage(data?.selfCheck?.stage ?? null);
      })
      .catch(miss);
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
  }, [targetLanguage, locale, isPremium, identity, tries]);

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
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {unread && !started ? (
          <LoadAgain
            ui={ui}
            onAgain={() => {
              setUnread(false);
              setTries((n) => n + 1);
            }}
          />
        ) : loading ? (
          <p className="text-sm text-slate-400">{ui.loading}</p>
        ) : started ? (
          <div className="mx-auto max-w-2xl">
            <NotebookSection ui={ui} locale={locale} language={targetLanguage} isPremium={isPremium} view={view} />
          </div>
        ) : (
          <div className="mx-auto flex max-w-md flex-col gap-4">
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
