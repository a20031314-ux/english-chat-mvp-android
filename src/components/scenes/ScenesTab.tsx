"use client";

import { useEffect, useRef, useState } from "react";
import { GoRow, LEARNED_TEXT, LearnedMark } from "@/components/Controls";
import { ScenePlayer } from "@/components/scenes/ScenePlayer";
import type { Locale, UICopy } from "@/lib/copy";
import { onExamRecords } from "@/lib/exam/marks";
import { CLIPS, clipOf, GROUPS, openClip, PURPOSES, readPlace, stillOf, type Group, type Purpose } from "@/lib/scenes/scenes";

/**
 * 영상 학습 탭(영어만) — 맨 위 큰 그림 하나가 지금 볼 영상(보던 것, 없으면 첫 영상), 아래로 분야를 고르면(처음엔 보던 영상의 분야) 작은 묶음마다 그림 줄.
 * 제목은 그 영상에 나오는 말을 영어 그대로, 본 영상은 학습함 표시. 점수·개수·진척 표시는 두지 않는다.
 * onOld가 있으면(숨기기 전부터 구독 중인 사람) 맨 위 줄로 옛 영상 학습을 연다.
 */
export function ScenesTab({ ui, locale, onOld }: { ui: UICopy; locale: Locale; onOld?: () => void }) {
  const [place, setPlace] = useState(readPlace);
  const [open, setOpen] = useState<string | null>(null);
  const names: Record<Purpose, string> = { daily: ui.purposeDaily, solve: ui.purposeSolve, work: ui.purposeWork, travel: ui.selfUseTravel, interview: ui.purposeInterview, idiom: ui.notebookIdioms };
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
    exercise: ui.sceneGroupExercise,
    opinion: ui.sceneGroupOpinion,
    coworker: ui.sceneGroupCoworker,
    meeting: ui.sceneGroupMeeting,
    tasks: ui.sceneGroupTasks,
    report: ui.sceneGroupReport,
    media: ui.sceneGroupMedia,
    depart: ui.sceneGroupDepart,
    sights: ui.sceneGroupSights,
    local: ui.sceneGroupLocal,
    interview: ui.purposeInterview,
    nerves: ui.sceneIdiomNerves,
    joy: ui.sceneIdiomJoy,
    upset: ui.sceneIdiomUpset,
    person: ui.sceneIdiomPerson,
    relation: ui.sceneIdiomRelation,
    talk: ui.sceneIdiomTalk,
    trust: ui.sceneIdiomTrust,
    know: ui.sceneIdiomKnow,
    decide: ui.sceneIdiomDecide,
    timing: ui.sceneIdiomTiming,
    try: ui.sceneIdiomTry,
    effort: ui.sceneIdiomEffort,
    success: ui.sceneIdiomSuccess,
    fail: ui.sceneIdiomFail,
    trouble: ui.sceneIdiomTrouble,
    money: ui.sceneIdiomMoney,
  };
  const close = () => {
    setOpen(null);
    setPlace(readPlace());
  };
  // 계정에서 받은 것이 들어오면 다시 읽는다.
  useEffect(() => onExamRecords((event) => (event === "synced" ? setPlace(readPlace()) : undefined)), []);
  const now = clipOf(place.id)!;
  const scroller = useRef<HTMLDivElement>(null);
  const purposes = useRef<HTMLElement>(null);
  // 보던 분야가 줄 끝에 있으면 처음부터 보이게 옆으로 민다.
  useEffect(() => {
    const nav = purposes.current!.getBoundingClientRect();
    const on = purposes.current!.querySelector("[aria-pressed=true]")!.getBoundingClientRect();
    purposes.current!.scrollBy({ left: on.left + on.width / 2 - nav.left - nav.width / 2 });
  }, []);
  const [purpose, setPurpose] = useState<Purpose>(now.purpose);
  // 연 영상이 다음에 이어 볼 영상.
  const start = (id: string) => {
    openClip(id);
    setOpen(id);
  };

  return (
    <div className="tb-panel flex h-full min-h-0 flex-col overflow-hidden rounded-2xl">
      <h1 className="sr-only">{ui.homeTabVideo}</h1>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto pb-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-7">
          {onOld ? <div className="-mb-7 px-4"><GoRow data-video-old label={ui.videoOldTitle} onClick={onOld} /></div> : null}
          <button type="button" data-scene-now={now.id} onClick={() => start(now.id)} className="relative block w-full text-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={stillOf(now.id)} alt="" className="aspect-[16/10] w-full object-cover sm:aspect-[64/27]" />
            <span className="absolute inset-x-0 bottom-0 flex items-end gap-4 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pb-4 pt-16">
              <span dir="ltr" lang="en" className="min-w-0 flex-1 text-heading font-semibold text-white rtl:text-end">
                {now.say}
              </span>
              <span aria-hidden className="tb-btn grid h-14 w-14 shrink-0 place-items-center rounded-full ps-1 text-heading">▶</span>
            </span>
          </button>

          <div className="flex flex-col gap-6">
            <nav ref={purposes} className="sticky top-0 z-10 flex gap-6 overflow-x-auto border-b border-line bg-canvas px-4">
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
                  {CLIPS.filter((clip) => clip.group === group).map((clip) => {
                    const seen = place.seen.includes(clip.id);
                    return (
                      <li key={clip.id} className="w-52 shrink-0 snap-start">
                        <button type="button" data-clip={clip.id} onClick={() => start(clip.id)} className="block w-full text-start">
                          <span className="relative block">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={stillOf(clip.id)} alt="" loading="lazy" className={`aspect-video w-full rounded-xl object-cover ${seen ? "opacity-50" : ""}`} />
                            {seen ? <LearnedMark label={ui.learnedMark} className="absolute start-2 top-2" /> : null}
                          </span>
                          <span dir="ltr" lang="en" className={`mt-2 block text-body rtl:text-end ${seen ? LEARNED_TEXT : "text-slate-200"}`}>
                            {clip.say}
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
    </div>
  );
}
