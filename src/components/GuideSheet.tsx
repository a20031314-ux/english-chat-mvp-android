"use client";

import { useAiChatOpen } from "@/lib/useAiChatOpen";
import { useEffect, useRef, useState } from "react";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { apiUrl } from "@/lib/apiBase";
import { onAppIntent } from "@/lib/appIntents";
import type { Locale, UICopy } from "@/lib/copy";
import type { GuideChapter, GuideGo } from "@/lib/guide/content";
import { fillGuideLabels, loadGuide, readCachedGuide, type GuideData } from "@/lib/guide/client";
import type { GuideSlideGroup } from "@/lib/guide/slides";

/**
 * 사용법 창 하나(2026-10-20, hub/app/DESIGN.md "안내 글"). 위쪽 "?"는 지금 화면의 기능 칸으로 열고,
 * 새로워진 점의 "자세히"는 그 칸으로 연다(appIntent `openGuide`). 기능별 묶음마다 "이 화면으로 가기".
 *
 * 장마다 넘겨 보기 장면만(lib/guide/slides.ts, 문구는 그림 안) — 장 이름·칸 칩은 서버(/api/guide)가 {ui:<키>}로 준다.
 * 장면이 없는 장(옛 앱용 글만 있는 장)은 이 앱에선 안 보인다.
 * 여는 버튼들은 지금 숨김(lib/guideOpen.ts) — 이 창은 스위치를 켜면 그대로 돌아온다.
 */

/** 화면 → 처음 펼칠 묶음. */
const SCREEN_CHAPTER: Record<string, string> = {
  talk: "ai-call",
  chat: "ai-chat",
  roleplay: "ai-call",
  messages: "messages",
  video: "video",
  people: "people",
  rooms: "rooms",
  map: "my",
  log: "my",
  exam: "ai-call",
};

/**
 * 장 안의 넘겨 보기(2026-11-14, lib/guide/slides.ts): 칸 칩 → 첫 장 = 그 칸의 핵심, 옆으로 넘기면 세부.
 * 문구는 그림 안에 있다 — 여기선 칸 이름(화면 문구)만.
 */
function SlideDeck({ groups, ui, locale, section }: { groups: GuideSlideGroup[]; ui: UICopy; locale: string; section?: string }) {
  // 새로워진 점 "자세히"가 예전 칸 id로 열면 그 칸을 대신하는 칸을 고른 채로(slides.ts covers).
  const [groupId, setGroupId] = useState((section && groups.find((one) => one.covers?.includes(section))?.id) ?? groups[0]?.id ?? "");
  const [at, setAt] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const group = groups.find((one) => one.id === groupId) ?? groups[0];
  if (!group) return null;
  const go = (index: number) => {
    const root = track.current;
    if (!root) return;
    const next = Math.max(0, Math.min(group.slides.length - 1, index));
    root.scrollTo({ left: next * root.clientWidth * (document.dir === "rtl" ? -1 : 1), behavior: "smooth" });
  };
  return (
    <div data-guide-slides className="flex flex-col gap-3">
      {groups.length > 1 ? (
      <div className="flex flex-wrap gap-2" role="tablist">
        {groups.map((one) => (
          <button
            key={one.id}
            type="button"
            role="tab"
            data-guide-slide-group={one.id}
            aria-selected={one.id === group.id}
            onClick={() => {
              setGroupId(one.id);
              setAt(0);
              track.current?.scrollTo({ left: 0 });
            }}
            className={`rounded-full px-3 py-1 text-caption ${one.id === group.id ? "font-semibold text-pick underline decoration-2 underline-offset-8" : "border border-line text-slate-300 hover:bg-white/10"}`}
          >
            {fillGuideLabels(one.title, ui)}
          </button>
        ))}
      </div>
      ) : null}
      <div
        ref={track}
        key={group.id}
        onScroll={(event) => {
          const root = event.currentTarget;
          setAt(Math.round(Math.abs(root.scrollLeft) / Math.max(1, root.clientWidth)));
        }}
        className="flex snap-x snap-mandatory overflow-x-auto"
      >
        {group.slides.map((slide) => (
          // 높이를 미리 잡아 둔다 — 그림이 늦게 와도 "자세히"로 연 장까지 내려간 자리가 밀리지 않게.
          <div key={slide.shot} className="flex h-[70vh] w-full shrink-0 snap-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={apiUrl(`/guide/${locale}/${slide.shot}.webp`)} alt={slide.title} loading="lazy" className="h-full w-auto max-w-full rounded-2xl object-contain" />
          </div>
        ))}
      </div>
      {group.slides.length > 1 ? (
        <div className="flex items-center justify-between">
          <button type="button" aria-label={ui.studyChapterPrev} onClick={() => go(at - 1)} disabled={at === 0} className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-slate-200 disabled:opacity-30">
            <span aria-hidden className="inline-block rtl:rotate-180">‹</span>
          </button>
          <div className="flex gap-1.5">
            {group.slides.map((slide, index) => (
              <span key={slide.shot} className={`h-1.5 rounded-full ${index === at ? "w-4 bg-platinum" : "w-1.5 bg-white/20"}`} />
            ))}
          </div>
          <button type="button" aria-label={ui.studyChapterNext} onClick={() => go(at + 1)} disabled={at >= group.slides.length - 1} className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-slate-200 disabled:opacity-30">
            <span aria-hidden className="inline-block rtl:rotate-180">›</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function GuideButton({
  ui,
  locale,
  tab,
  availableGo,
  onGo,
}: {
  ui: UICopy;
  locale: Locale;
  /** 지금 화면(AppHome 탭). */
  tab: string;
  /** 이 빌드에서 열 수 있는 곳 — 없는 기능(iOS의 사람·Room 등)의 묶음은 보이지 않는다. */
  availableGo: GuideGo[];
  onGo: (go: GuideGo) => void;
}) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<GuideData | null>(null);
  const [failed, setFailed] = useState(false);
  // 펼칠 곳: 묶음 id, 또는 칸 id(새로워진 점에서).
  const [target, setTarget] = useState<{ chapter: string; section?: string }>({ chapter: "my" });
  const scroller = useRef<HTMLDivElement>(null);
  const chatOpen = useAiChatOpen();

  const openAt = (next: { chapter?: string; section?: string }) => {
    setTarget({ chapter: next.chapter ?? (tab === "talk" && chatOpen ? "ai-chat" : SCREEN_CHAPTER[tab]) ?? "my", section: next.section });
    setFailed(false);
    setOpen(true);
  };

  // 새로워진 점 "자세히": 그 칸으로.
  useEffect(() => onAppIntent("openGuide", (detail) => openAt(detail)));

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void loadGuide(locale).then((loaded) => {
      if (cancelled) return;
      if (loaded) setData(loaded);
      else setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [open, locale]);

  const shown = data ?? (open ? readCachedGuide(locale) : null);
  const slides = shown?.slides ?? {};
  // 장면이 있는 장만(옛 앱용 글만 있는 장은 안 보인다).
  const chapters: GuideChapter[] = (shown?.chapters ?? []).filter((chapter) => availableGo.includes(chapter.go) && slides[chapter.id]?.length);
  // 새로워진 점 "자세히"는 칸 id로 연다 — 그 칸을 대신하는 장면 칸(covers)이 든 장으로.
  const sectionChapter = target.section
    ? chapters.find((chapter) => slides[chapter.id]?.some((group) => group.covers?.includes(target.section!)) || chapter.sections.some((row) => row.id === target.section))?.id
    : undefined;
  const focusChapter = sectionChapter ?? target.chapter;

  // 열리면 그 묶음(또는 칸)으로 내린다.
  useEffect(() => {
    if (!open || !chapters.length) return;
    const element = scroller.current?.querySelector(`[data-guide-chapter="${focusChapter}"]`);
    if (element instanceof HTMLElement) element.scrollIntoView({ block: "start" });
  }, [open, chapters.length, focusChapter, target.section]);

  const jump = (chapterId: string) => {
    const element = scroller.current?.querySelector(`[data-guide-chapter="${chapterId}"]`);
    if (element instanceof HTMLElement) element.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => openAt({})}
        aria-label={ui.guideOpen}
        title={ui.guideOpen}
        className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-white/5 text-note font-semibold text-slate-100 hover:bg-white/10"
      >
        ?
      </button>
      {open ? (
        <FullScreenLayer>
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))]">
            <h2 className="text-chat font-semibold text-ink">{ui.guideOpen}</h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-line px-3 py-1.5 text-caption text-slate-200 hover:bg-white/10"
            >
              {ui.guideClose}
            </button>
          </div>
          <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-line px-4 py-2" role="tablist">
            {chapters.map((chapter) => (
              <button
                key={chapter.id}
                type="button"
                role="tab"
                aria-selected={focusChapter === chapter.id}
                onClick={() => {
                  setTarget({ chapter: chapter.id });
                  jump(chapter.id);
                }}
                className={`shrink-0 rounded-full px-3 py-1 text-caption ${
                  focusChapter === chapter.id ? "font-semibold text-pick underline decoration-2 underline-offset-8" : "border border-line text-slate-300 hover:bg-white/10"
                }`}
              >
                {fillGuideLabels(chapter.title, ui)}
              </button>
            ))}
          </div>
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] pt-4">
            {chapters.length ? (
              <div className="mx-auto flex max-w-xl flex-col gap-10">
                {chapters.map((chapter) => (
                  <div key={chapter.id} data-guide-chapter={chapter.id} className="scroll-mt-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                      <h2 className="text-title font-semibold text-ink">{fillGuideLabels(chapter.title, ui)}</h2>
                      {/* 글에는 가는 길을 쓰지 않는다: 그 화면으로는 이 버튼이 데려간다. */}
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onGo(chapter.go);
                        }}
                        className="shrink-0 rounded-lg border border-line px-3 py-1.5 text-caption text-slate-200 hover:bg-white/10"
                      >
                        {ui.guideGoThere} <span aria-hidden className="inline-block rtl:rotate-180">›</span>
                      </button>
                    </div>
                    <SlideDeck key={target.section ?? ""} groups={slides[chapter.id] ?? []} ui={ui} locale={locale} section={sectionChapter === chapter.id ? target.section : undefined} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-10 text-center text-note text-slate-400">{failed ? ui.guideUnavailable : ui.loading}</p>
            )}
          </div>
        </FullScreenLayer>
      ) : null}
    </>
  );
}
