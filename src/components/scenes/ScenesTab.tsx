"use client";

import { useEffect, useRef, useState } from "react";
import { SeenMark } from "@/components/scenes/SceneParts";
import { AgainPlayer, ScenePlayer } from "@/components/scenes/ScenePlayer";
import { TabTitle } from "@/components/TabIcons";
import type { Locale, UICopy } from "@/lib/copy";
import { onExamRecords } from "@/lib/exam/marks";
import { EPISODES, episodeOf, GROUPS, isSeen, PURPOSES, readAgain, readPlace, saveScene, stillOf, type Again, type Group, type Purpose } from "@/lib/scenes/scenes";

/**
 * 영상 회화 탭(영어만) — 맨 위 큰 그림 하나가 지금 볼 장면(보던 자리, 없으면 첫 편), 아래로 분야를 고르면(처음엔 보던 편의 분야) 작은 묶음마다 그림 줄.
 * 제목은 그 편의 핵심 표현을 영어 그대로, 다 본 편은 그림에 ✓.
 * 역할에서 막힌 말이 있을 때만 "다시 볼 표현" 줄이 생긴다. 점수·개수·진척 표시는 두지 않는다.
 */
export function ScenesTab({ ui, locale }: { ui: UICopy; locale: Locale }) {
  const [place, setPlace] = useState(readPlace);
  const [again, setAgain] = useState(readAgain);
  const [open, setOpen] = useState<{ ep: string; scene: number } | null>(null);
  const [review, setReview] = useState<Again[] | null>(null);
  const names: Record<Purpose, string> = { daily: ui.purposeDaily, people: ui.purposePeople, work: ui.purposeWork, travel: ui.selfUseTravel, interview: ui.purposeInterview };
  const groupNames: Record<Group, string> = {
    home: ui.sceneGroupHome,
    clothes: ui.sceneGroupClothes,
    shops: ui.sceneGroupShops,
    road: ui.sceneGroupRoad,
    phone: ui.sceneGroupPhone,
    favors: ui.sceneGroupFavors,
    health: ui.sceneGroupHealth,
    learning: ui.sceneGroupLearning,
    first: ui.sceneGroupFirst,
    plans: ui.sceneGroupPlans,
    news: ui.sceneGroupNews,
    feelings: ui.sceneGroupFeelings,
    hobby: ui.sceneGroupHobby,
    opinion: ui.sceneGroupOpinion,
    coworker: ui.sceneGroupCoworker,
    meeting: ui.sceneGroupMeeting,
    report: ui.sceneGroupReport,
    media: ui.sceneGroupMedia,
    depart: ui.sceneGroupDepart,
    sights: ui.sceneGroupSights,
    local: ui.sceneGroupLocal,
    interview: ui.purposeInterview,
  };
  const close = () => {
    setOpen(null);
    setReview(null);
    setPlace(readPlace());
    setAgain(readAgain());
  };
  // 계정에서 받은 것이 들어오면 다시 읽는다.
  useEffect(() => onExamRecords((event) => {
    if (event !== "synced") return;
    setPlace(readPlace());
    setAgain(readAgain());
  }), []);
  const now = episodeOf(place.ep)!;
  const scroller = useRef<HTMLDivElement>(null);
  const [purpose, setPurpose] = useState<Purpose>(now.purpose);
  // 연 편이 다음에 이어 볼 편.
  const start = (ep: string, scene: number) => {
    saveScene(ep, scene);
    setOpen({ ep, scene });
  };

  return (
    <div className="tb-panel flex h-full min-h-0 flex-col overflow-hidden rounded-2xl">
      <header className="flex shrink-0 items-center border-b border-line px-4 py-3">
        <TabTitle tab="scenes" label={ui.homeTabScenes} />
      </header>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto pb-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-7">
          <button type="button" data-scene-now={now.id} onClick={() => start(place.ep, place.scene)} className="relative block w-full text-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={stillOf(now.id)} alt="" className="aspect-[16/10] w-full object-cover sm:aspect-[64/27]" />
            <span className="absolute inset-x-0 bottom-0 flex items-end gap-4 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pb-4 pt-16">
              <span dir="ltr" lang="en" className="min-w-0 flex-1 text-heading font-semibold text-white rtl:text-end">
                {now.say}
              </span>
              <span aria-hidden className="tb-btn grid h-14 w-14 shrink-0 place-items-center rounded-full ps-1 text-heading">▶</span>
            </span>
          </button>

          {again.length ? (
            <button type="button" data-scene-again onClick={() => setReview(again)} className="flex min-h-14 items-center gap-4 px-4 text-start">
              <span aria-hidden className="text-heading text-warn">↺</span>
              <span className="flex-1 text-title font-semibold text-ink">{ui.sceneAgain}</span>
              <span aria-hidden className="text-title text-slate-500 rtl:rotate-180">›</span>
            </button>
          ) : null}

          <div className="flex flex-col gap-6">
            <nav className="sticky top-0 z-10 flex gap-6 overflow-x-auto border-b border-line bg-canvas px-4">
              {PURPOSES.map((id) => (
                <button
                  key={id}
                  type="button"
                  data-purpose={id}
                  aria-pressed={id === purpose}
                  onClick={(event) => {
                    setPurpose(id);
                    // 아래까지 내려가 있었으면 새 분야의 첫 묶음부터 보이게.
                    const nav = event.currentTarget.parentElement!;
                    scroller.current!.scrollTop -= nav.getBoundingClientRect().top - nav.parentElement!.getBoundingClientRect().top;
                    event.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
                  }}
                  className={`min-h-12 shrink-0 whitespace-nowrap border-b-2 text-body ${id === purpose ? "border-platinum font-semibold text-ink" : "border-transparent text-slate-500"}`}
                >
                  {names[id]}
                </button>
              ))}
            </nav>
            {GROUPS[purpose].map((group: Group) => (
              <section key={group} data-group={group} className="flex flex-col gap-3">
                {GROUPS[purpose].length > 1 ? <h2 className="px-4 text-title font-semibold text-ink">{groupNames[group]}</h2> : null}
                <ol className="flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-1">
                  {EPISODES.filter((episode) => episode.group === group).map((episode) => {
                    const seen = isSeen(episode, place.seen);
                    return (
                      <li key={episode.id} className="w-52 shrink-0 snap-start">
                        <button type="button" data-episode={episode.id} onClick={() => start(episode.id, episode.id === place.ep ? place.scene : 0)} className="block w-full text-start">
                          <span className="relative block">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={stillOf(episode.id)} alt="" loading="lazy" className={`aspect-video w-full rounded-xl object-cover ${seen ? "opacity-50" : ""}`} />
                            {seen ? <SeenMark label={ui.sceneSeen} /> : null}
                          </span>
                          <span dir="ltr" lang="en" className={`mt-2 block text-body rtl:text-end ${seen ? "text-slate-500" : "text-slate-200"}`}>
                            {episode.say}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>
          <p className="px-4 text-caption text-slate-500" dir="ltr">VOA Learning English</p>
        </div>
      </div>
      {open ? <ScenePlayer start={open} ui={ui} locale={locale} onClose={close} /> : null}
      {review ? <AgainPlayer rows={review} ui={ui} locale={locale} onClose={close} /> : null}
    </div>
  );
}
