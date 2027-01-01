"use client";

import { useEffect, useState } from "react";
import { LEARNED_TEXT, LearnedMark, ViewTabs } from "@/components/Controls";
import { Plain } from "@/components/exam/opic/ExamParts";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { ClipRow } from "@/components/scenes/SceneParts";
import { ScenePlayer } from "@/components/scenes/ScenePlayer";
import { onAppIntent, takeAppIntent } from "@/lib/appIntents";
import type { Locale, UICopy } from "@/lib/copy";
import { onExamRecords } from "@/lib/exam/marks";
import { clipOf, clipsOf, GROUPS, openClip, readPlace, SCENE_PURPOSES, stillOf, type Clip, type Group, type Purpose } from "@/lib/scenes/scenes";
import { studiedDay } from "@/lib/studied";
import { useStudied } from "@/lib/useStudied";

/**
 * 영상 회화 탭(영어만) — 맨 위 큰 그림 하나가 지금 볼 영상(보던 것, 없으면 첫 영상), 아래는 [장면 | 표현] 두 갈래(처음엔 보던 영상의 쪽).
 * 장면은 분야마다 묶음 카드 한 줄, 표현은 관용 표현 묶음 카드. 묶음을 누르면 그 안의 영상 목록.
 * 제목은 그 영상에 나오는 말을 영어 그대로, 본 영상은 학습함 표시. 점수·개수·진척 표시는 두지 않는다.
 */
export function ScenesTab({ ui, locale }: { ui: UICopy; locale: Locale }) {
  const [place, setPlace] = useState(readPlace);
  const [open, setOpen] = useState<{ id: string; s?: number } | null>(() => takeAppIntent("openScene", ({ id }) => clipOf(id) !== null));
  const [group, setGroup] = useState<Group | null>(null);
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
  const now = clipOf(place.id)!;
  const [side, setSide] = useState<"scenes" | "idiom">(now.purpose === "idiom" ? "idiom" : "scenes");
  // 계정에서 받은 것이 들어오면 다시 읽는다.
  useEffect(() => onExamRecords((event) => (event === "synced" ? setPlace(readPlace()) : undefined)), []);
  useEffect(
    () =>
      onAppIntent("openScene", ({ id, s }) => {
        if (clipOf(id)) setOpen({ id, s });
      }),
    [],
  );
  const close = () => {
    setOpen(null);
    setPlace(readPlace());
  };
  // 연 영상이 다음에 이어 볼 영상.
  const start = (id: string) => {
    openClip(id);
    setOpen({ id });
  };
  const seen = (clip: Clip) => place.seen.includes(clip.id);
  const studied = useStudied();
  const dayOf = (clip: Clip) => studiedDay(studied("clip", clip.id)?.last ?? 0, locale);
  const groupCard = (one: Group) => (
    <ImageCard key={one} data-group={one} still={clipsOf(one)[0]!.id} name={groupNames[one]} learned={clipsOf(one).every(seen) ? ui.learnedMark : undefined} onClick={() => setGroup(one)} />
  );

  return (
    <div aria-label={ui.homeTabScenes} className="h-full min-h-0 overflow-y-auto pb-6">
      <div className="mx-auto flex max-w-3xl flex-col">
        <button type="button" data-scene-now={now.id} onClick={() => start(now.id)} className="relative block w-full text-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={stillOf(now.id)} alt="" className="aspect-[5/3] w-full object-cover sm:aspect-[64/27]" />
          <span className="absolute inset-x-0 bottom-0 flex items-end gap-4 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pb-4 pt-16">
            <span dir="ltr" lang="en" className="min-w-0 flex-1 text-focus font-bold text-white rtl:text-end">
              {now.say}
            </span>
            <span aria-hidden className="grid size-13 shrink-0 place-items-center rounded-full bg-act ps-1 text-heading text-white">▶</span>
          </span>
        </button>
        <div className="sticky top-0 z-10 bg-canvas">
          <ViewTabs big wide mark="scene-side" label={ui.homeTabScenes} value={side} onPick={setSide} tabs={[{ id: "scenes", name: ui.sceneSideScenes }, { id: "idiom", name: ui.partExpression }]} />
        </div>
        {side === "idiom" ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 px-4 pt-5 sm:grid-cols-3">{GROUPS.idiom.map(groupCard)}</div>
        ) : (
          <div className="flex flex-col gap-8 pt-5">
            {SCENE_PURPOSES.map((purpose) => (
              <section key={purpose} data-purpose={purpose} className="flex flex-col gap-3">
                <h2 className="px-4 text-title font-bold text-ink">{names[purpose]}</h2>
                <div className="flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 *:w-39 *:shrink-0 *:snap-start">
                  {/* 묶음이 하나뿐인 분야는 묶음을 거치지 않고 영상이 바로 나온다. */}
                  {GROUPS[purpose].length > 1
                    ? GROUPS[purpose].map(groupCard)
                    : clipsOf(GROUPS[purpose][0]!).map((clip) => <ImageCard key={clip.id} data-clip={clip.id} still={clip.id} name={clip.say} english learned={seen(clip) ? ui.learnedMark : undefined} day={dayOf(clip)} onClick={() => start(clip.id)} />)}
                </div>
              </section>
            ))}
          </div>
        )}
        <p className="px-4 pt-8 text-note text-slate-400" dir="ltr">VOA Learning English</p>
      </div>
      {group ? (
        <FullScreenLayer>
          <Plain title={groupNames[group]} back={ui.guideClose} inner onBack={() => setGroup(null)}>
            <ol className="flex flex-col gap-5">
              {clipsOf(group).map((clip) => (
                <li key={clip.id}>
                  <ClipRow clip={clip} learned={seen(clip) ? ui.learnedMark : undefined} day={dayOf(clip)} onClick={() => start(clip.id)} />
                </li>
              ))}
            </ol>
          </Plain>
        </FullScreenLayer>
      ) : null}
      {open ? <ScenePlayer start={open.id} line={open.s} ui={ui} locale={locale} onClose={close} /> : null}
    </div>
  );
}

/** 그림과 이름 — 묶음이나 영상 하나. */
function ImageCard({ still, name, english = false, learned, day, onClick, ...data }: { still: string; name: string; english?: boolean; /** 다 본 것이면 `ui.learnedMark`. */ learned?: string; /** 본 날 — `studiedDay`. */ day?: string; onClick: () => void; [key: `data-${string}`]: string | undefined }) {
  return (
    <button type="button" {...data} onClick={onClick} className="block w-full text-start">
      <span className="relative block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={stillOf(still)} alt="" loading="lazy" className={`aspect-video w-full rounded-xl object-cover ${learned ? "opacity-50" : ""}`} />
        {learned ? <LearnedMark label={learned} className="absolute end-2 top-2" /> : null}
      </span>
      <span dir={english ? "ltr" : "auto"} lang={english ? "en" : undefined} className={`mt-2 block text-chat font-semibold ${english ? "rtl:text-end" : ""} ${learned ? LEARNED_TEXT : "text-ink"}`}>
        {name}
      </span>
      {day ? <span className="mt-1 block text-note text-slate-400">{day}</span> : null}
    </button>
  );
}
