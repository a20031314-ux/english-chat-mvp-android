"use client";

import { useEffect, useState } from "react";
import { ChoiceRow, GoRow, LineIcon, ViewTabs, LearnedMark } from "@/components/Controls";
import { Plain } from "@/components/exam/opic/ExamParts";
import { FullScreenLayer, PeekLayer } from "@/components/FullScreenLayer";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { Reader } from "@/components/reading/Reader";
import { onAppIntent, takeAppIntent } from "@/lib/appIntents";
import type { Locale, UICopy } from "@/lib/copy";
import { onExamRecords } from "@/lib/exam/marks";
import { choicesOf, findWorks, GROUPS, KINDS, partIds, partOf, readingNow, readPlace, refreshNews, workDone, type Filter, type Group, type Kind, type Work } from "@/lib/reading/reading";
import { studiedDay } from "@/lib/studied";
import { useStudied } from "@/lib/useStudied";

/** 표지 색 — 주제마다. */
const COVER: Record<string, string> = {
  story: "bg-menu-orange/15 text-menu-orange",
  science: "bg-menu-sky/15 text-menu-sky",
  mind: "bg-menu-violet/15 text-menu-violet",
  society: "bg-white/10 text-slate-300",
  culture: "bg-menu-orange/15 text-menu-orange",
  life: "bg-menu-orange/15 text-menu-orange",
  history: "bg-menu-violet/15 text-menu-violet",
  health: "bg-menu-sky/15 text-menu-sky",
  nature: "bg-menu-sky/15 text-menu-sky",
  environment: "bg-menu-sky/15 text-menu-sky",
  sports: "bg-menu-violet/15 text-menu-violet",
};

/** 갈래마다 값의 차례와 이름. 자료에 새 값이 생기면 여기 더한다(reading.test.ts가 빠진 것을 잡는다). */
export const valueNames = (ui: UICopy): Record<Group, Record<string, string>> => ({
  level: { 1: ui.readEasy, 2: ui.readMiddle, 3: ui.readHard },
  topic: { story: ui.readTopicStory, science: ui.readTopicScience, mind: ui.readTopicMind, society: ui.topicSociety, culture: ui.readTopicCulture, life: ui.readTopicLife, history: ui.readTopicHistory, health: ui.readTopicHealth, business: ui.readTopicBusiness, nature: ui.topicNature, environment: ui.opicTopicEnvironment, sports: ui.discoverTopicSports },
  words: { basic: ui.readWordsBasic, academic: ui.readWordsAcademic },
  grammar: { past: ui.readPast, compare: ui.readCompare, passive: ui.readPassive, relative: ui.readRelative, if: ui.readIf, inversion: ui.readInversion, perfect: ui.readPerfect, modal: ui.readModal, participle: ui.readParticiple, verbal: ui.readVerbal, clause: ui.readClause },
});

type Open = { at: "work"; id: string } | { at: "part"; id: string; s?: number; /** 차례 화면에서 열었으면 닫을 때 그리로. */ from?: string };

/**
 * 읽기 탭(영어만) — 맨 위 큰 카드 하나가 읽던 글(없으면 첫 글), 아래로 자료 종류(문학·독서·뉴스·논문)마다 표지. 수준·주제·단어·문법으로 고른다.
 * 점수·개수·진척 표시는 두지 않는다. 다 읽은 글과 작품은 학습함 표시와 읽은 날.
 */
export function ReadingTab({ ui, locale }: { ui: UICopy; locale: Locale }) {
  const asked = (): Open | null => {
    const want = takeAppIntent("openReading");
    return want && partOf(want.id) ? { at: "part", ...want } : null;
  };
  const [opened, setOpen] = useState<Open | null>(asked);
  // 보던 기사가 서버에서 내려갔으면 닫는다.
  const open = opened && partOf(opened.at === "work" ? `${opened.id}-1` : opened.id) ? opened : null;
  const [now, setNow] = useState(readingNow);
  const [done, setDone] = useState(() => readPlace().done);
  const [kind, setKind] = useState<Kind>(() => partOf(readingNow().id)!.work.kind);
  const [filter, setFilter] = useState<Filter>({});
  const [picking, setPicking] = useState<Group | null>(null);

  const reload = () => {
    setNow(readingNow());
    setDone(readPlace().done);
  };
  useEffect(() => void refreshNews().then((fresh) => (fresh ? reload() : undefined)), []);
  useEffect(() => onExamRecords((event) => (event === "synced" ? reload() : undefined)), []);
  useEffect(
    () =>
      onAppIntent("openReading", ({ id, s }) => {
        if (partOf(id)) setOpen({ at: "part", id, s });
      }),
    [],
  );

  // 읽은 날 — 여러 편이면 마지막에 읽은 편의 날.
  const studied = useStudied();
  const dayOf = (ids: readonly string[]) => studiedDay(Math.max(0, ...ids.map((id) => studied("read", id)?.last ?? 0)), locale);
  const names = valueNames(ui);
  const groupName: Record<Group, string> = { level: ui.readLevel, topic: ui.vocabByTopic, words: ui.partVocab, grammar: ui.partGrammar };
  const kindName: Record<Kind, string> = { literature: ui.readLiterature, general: ui.readGeneral, news: ui.readNews, paper: ui.readPapers };
  const choices = (group: Group) => choicesOf(kind, filter, group, Object.keys(names[group]));
  const openWork = (work: Work) => setOpen(work.parts.length > 1 ? { at: "work", id: work.id } : { at: "part", id: `${work.id}-1` });
  const inWork = open?.at === "work" ? partOf(`${open.id}-1`)!.work : null;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-2">
      <h1 className="sr-only">{ui.discoverTypeReading}</h1>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 pb-6 pt-2">
        <button type="button" data-read-now={now.id} onClick={() => setOpen({ at: "part", id: now.id })} className="flex min-h-56 w-full flex-col justify-between gap-6 rounded-2xl bg-surface-raised p-5 text-start hover:bg-white/10">
          <span dir="ltr" lang="en" className="line-clamp-5 font-serif text-heading leading-relaxed text-ink rtl:text-end">
            {now.line}
          </span>
          <span dir="ltr" lang="en" className="flex flex-col gap-0.5 rtl:text-end">
            <span className="text-chat font-semibold text-ink">{now.title}</span>
            <span className="truncate text-note text-slate-400">{now.author}</span>
          </span>
        </button>

        <div className="flex flex-col gap-4">
          <ViewTabs
            label={ui.discoverTypeReading}
            value={kind}
            mark="read-kind"
            tabs={KINDS.filter((id) => findWorks(id, {}).length).map((id) => ({ id, name: kindName[id] }))}
            onPick={(next) => {
              setKind(next);
              setFilter({});
            }}
          />
          <div className="flex flex-wrap gap-x-5">
            {GROUPS.filter((group) => filter[group] || choices(group).length > 1).map((group) => (
              <button key={group} type="button" data-read-group={group} aria-haspopup="dialog" onClick={() => setPicking(group)} className={`inline-flex min-h-11 items-center gap-1 text-chat ${filter[group] ? "font-bold text-pick" : "text-slate-300"}`}>
                {filter[group] ? names[group][filter[group]!] : groupName[group]}
                <LineIcon name="down" className="size-4" />
              </button>
            ))}
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {findWorks(kind, filter).map((work) => (
              <li key={work.id}>
                <button type="button" data-work={work.id} onClick={() => openWork(work)} dir="ltr" lang="en" className={`relative flex aspect-[3/4] w-full flex-col justify-between gap-3 overflow-hidden rounded-2xl p-4 text-start ${COVER[work.topic] ?? COVER.society}`}>
                  <span className={`line-clamp-6 font-serif font-semibold text-ink ${work.title.length > 40 ? "text-chat" : "text-title"}`}>{work.title}</span>
                  <span className="line-clamp-2 pe-8 text-note">{[workDone(work, done) && dayOf(partIds(work)), work.author].filter(Boolean).join(" · ")}</span>
                  {workDone(work, done) ? (
                    <LearnedMark label={ui.learnedMark} className="absolute bottom-3 end-3" />
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
        {/* 읽기 탭 맨 아래 네이티브 하나. */}
        <NativeAdSlot feedId="reading" slotKey="reading-end" />
      </div>

      {picking ? (
        <PeekLayer onClose={() => setPicking(null)}>
          <div role="radiogroup" aria-label={groupName[picking]} data-read-choices={picking} className="overflow-y-auto px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            <h2 className="pb-2 text-title font-semibold text-ink">{groupName[picking]}</h2>
            {[undefined, ...choices(picking)].map((value) => (
              <ChoiceRow
                key={value ?? ""}
                data-read-choice={value ?? "all"}
                label={value ? names[picking][value] : ui.vocabByAll}
                on={filter[picking] === value}
                onClick={() => {
                  setFilter({ ...filter, [picking]: value });
                  setPicking(null);
                }}
              />
            ))}
          </div>
        </PeekLayer>
      ) : null}
      {inWork ? (
        <FullScreenLayer>
          <Plain title={inWork.title} back={ui.guideClose} onBack={() => setOpen(null)}>
            <div className="flex flex-col">
              {partIds(inWork).map((id, index) => (
                <GoRow
                  key={id}
                  data-part={id}
                  lang="en"
                  label={
                    <span className="flex flex-col gap-0.5">
                      {done.includes(id) && dayOf([id]) ? <span className="text-note font-normal">{dayOf([id])}</span> : null}
                      <span className="line-clamp-2">{inWork.parts[index]!.title ?? inWork.parts[index]!.first}</span>
                    </span>
                  }
                  learned={done.includes(id) ? ui.learnedMark : undefined}
                  onClick={() => setOpen({ at: "part", id, from: inWork.id })}
                />
              ))}
            </div>
          </Plain>
        </FullScreenLayer>
      ) : null}
      {open?.at === "part" ? (
        <Reader
          key={`${open.id}:${open.s ?? ""}`}
          id={open.id}
          start={open.s}
          ui={ui}
          locale={locale}
          onNext={(id) => setOpen({ ...open, id, s: undefined })}
          onClose={() => {
            reload();
            setOpen(open.from ? { at: "work", id: open.from } : null);
          }}
        />
      ) : null}
    </div>
  );
}
