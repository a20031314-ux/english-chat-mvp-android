"use client";

import { guideOpen } from "@/lib/guideOpen";
import { useEffect, useState } from "react";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { apiUrl } from "@/lib/apiBase";
import { appVersion } from "@/lib/appVersion";
import { sendAppIntent } from "@/lib/appIntents";
import type { Locale, UICopy } from "@/lib/copy";
import { useLearningLanguage } from "@/contexts/LearningLanguageContext";
import { wordQuizOpen } from "@/lib/exams";
import { voiceCallAvailable } from "@/lib/platform";
import {
  USE_SIGNAL_KEYS,
  WHATS_NEW_SEEN_KEY,
  noteVersionOf,
  pendingNotes,
  shotPath,
  type WhatsNewItem,
  type WhatsNewTab,
} from "@/lib/whatsNew";

/**
 * Decided once, during the first render and before anything else on the
 * screen has had a chance to write to storage: whether this launch is the
 * first one since an update. A fresh install looks like no use at all, which
 * is what tells it apart from someone arriving from a build without the sheet.
 */
function readPending(): WhatsNewItem[] {
  if (typeof window === "undefined") return [];
  try {
    const storage = window.localStorage;
    const seen = storage.getItem(WHATS_NEW_SEEN_KEY);
    const usedBefore = USE_SIGNAL_KEYS.some((key) => storage.getItem(key) !== null);
    return pendingNotes(seen, appVersion(), usedBefore);
  } catch {
    return [];
  }
}

function markSeen() {
  try {
    const version = appVersion();
    if (version) window.localStorage.setItem(WHATS_NEW_SEEN_KEY, version);
  } catch {
    // Without storage it shows again next launch, which is the lesser problem.
  }
}

/**
 * A picture taken in the learner's interface language, falling back to the
 * English set, and to no picture at all when offline.
 */
function Shot({ item, locale, alt }: { item: WhatsNewItem; locale: Locale; alt: string }) {
  const version = noteVersionOf(item);
  const [source, setSource] = useState<"own" | "en" | "none">("own");
  if (source === "none") return null;
  const folder = source === "own" ? locale : "en";
  const src = apiUrl(shotPath(version, folder, item.shot));
  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote, per-locale, and the app is a static export
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setSource(source === "own" && locale !== "en" ? "en" : "none")}
      className="mx-auto mt-3 max-h-[360px] w-full max-w-[300px] rounded-xl border border-white/10 object-cover object-top"
    />
  );
}

const MAX_CARDS = 4;

export function WhatsNewSheet({
  ui,
  locale,
  onOpenTab,
}: {
  ui: UICopy;
  locale: Locale;
  onOpenTab: (tab: WhatsNewTab) => void;
}) {
  const { targetLanguage } = useLearningLanguage();
  // 여러 버전을 건너뛰어도 카드는 최근 것부터 MAX_CARDS장(2026-10-29 사용자 "바뀐 점 첫 화면에 텍스트가 너무 많아").
  const [pending, setItems] = useState<WhatsNewItem[]>(readPending);
  // 홈·기록 화면 카드(tab map)는 그 화면이 있는 학습 언어에만, 통화 카드(tab talk)는 통화가 있는 앱에만.
  const items = pending.filter((item) => (item.tab !== "map" || wordQuizOpen(targetLanguage)) && (item.tab !== "talk" || voiceCallAvailable())).slice(0, MAX_CARDS);

  // Nothing to show still records the version, so a fresh install is not
  // mistaken for an update next time.
  useEffect(() => {
    if (items.length === 0) markSeen();
  }, [items.length]);

  if (items.length === 0) return null;

  const close = (tab?: WhatsNewTab) => {
    markSeen();
    setItems([]);
    if (tab) onOpenTab(tab);
  };
  // 카드는 제목 한 줄 + 그 버전의 그림만(2026-10-29) — 설명은 "자세히"(사용법 칸). 예전엔 사용법 칸 제목·글을 그대로 써서
  // 같은 칸(my.map)을 가리키는 카드가 모두 "단계로 보기"·같은 글·같은 그림이 됐다.
  const titleOf = (item: WhatsNewItem): string => String(ui[item.title]);

  return (
    <FullScreenLayer>
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))]">
        <h2 className="text-[15px] font-semibold text-neutral-100">{ui.whatsNewTitle}</h2>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4">
        <div className="mx-auto flex max-w-xl flex-col gap-8 pb-6">
          {items.map((item) => (
            <section key={item.id}>
              <h3 className="text-chat font-semibold text-ink">{titleOf(item)}</h3>
              <Shot item={item} locale={locale} alt={titleOf(item)} />
              <div className="mt-3 flex flex-wrap gap-2">
                {/* whatsNewTry(그 탭으로 옮기기만)는 뺐다 — 기능 없이 다른 탭으로만 가는 버튼 정리(사용자 2026-10-30). */}
                {item.guide && guideOpen() ? (
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      sendAppIntent("openGuide", { section: item.guide! });
                    }}
                    className="rounded-lg border border-line px-3 py-1.5 text-caption text-slate-200 hover:bg-white/10"
                  >
                    {ui.guideMore}
                  </button>
                ) : null}
              </div>
            </section>
          ))}
        </div>
      </div>
      <div className="shrink-0 border-t border-white/10 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-3">
        <button
          type="button"
          onClick={() => close()}
          className="w-full rounded-xl bg-act py-3 text-[14px] font-medium text-white"
        >
          {ui.whatsNewDone}
        </button>
      </div>
    </FullScreenLayer>
  );
}
