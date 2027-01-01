"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { LEARNED_TEXT, LearnedMark, LineIcon, type LineIconName } from "@/components/Controls";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { KITS } from "@/components/exam/ExamTab";
import { attemptName, holdOpic } from "@/components/exam/opic/OpicExam";
import { baseKindName } from "@/components/exam/opic/Result";
import { CallCircle, TodayStudy } from "@/components/home/TodayStudy";
import { SavedWord } from "@/components/MyTab";
import { Reader } from "@/components/reading/Reader";
import { ScenePlayer } from "@/components/scenes/ScenePlayer";
import { sendAppIntent } from "@/lib/appIntents";
import type { Locale, UICopy } from "@/lib/copy";
import { isChoice, isOrder, itemsOf, lineOf, pickItem, readSolved, ITEM_GROUPS, setOf, type ItemExam } from "@/lib/exam/items";
import { readyGroups, typeName } from "@/lib/exam/kit";
import { onExamRecords } from "@/lib/exam/marks";
import { DRILL_KINDS } from "@/lib/exam/opic/drill";
import { OPIC_GROUPS } from "@/lib/exam/opic/kit";
import { loadScripts } from "@/lib/exam/opic/scripts";
import { loadAttempts, type Attempt } from "@/lib/exam/opic/store";
import { fill } from "@/lib/exam/opic/study";
import { loadStudy, scriptsNow, type Scripts } from "@/lib/exam/opic/models";
import type { ExamId } from "@/lib/exams";
import { goalOf, readLevel, scriptGrade, type LearnGoals } from "@/lib/home/goals";
import { callTimes, clipsFor, readsFor, readyScenesNow } from "@/lib/home/plan";
import { freshFirst, shelfOrder, usedDays, type Shelf } from "@/lib/home/shelves";
import type { Plan, Task } from "@/lib/home/today";
import { voiceCallAvailable } from "@/lib/platform";
import { partOf } from "@/lib/reading/reading";
import { readCalls, readCallsOnServer, subscribeCalls } from "@/lib/roleplay/callStore";
import { clipOf, openClip, stillOf } from "@/lib/scenes/scenes";
import { studiedDay, studiedItems } from "@/lib/studied";
import { baseId } from "@/lib/tutors/myTutors";
import { sceneStudyId, type TutorScene } from "@/lib/tutors/scenes";
import { useTutors } from "@/lib/tutors/useTutors";
import { useStudied } from "@/lib/useStudied";
import { loadVocabulary } from "@/lib/vocabulary";

/** 한 칸에 보이는 카드 수. */
const SHOWN = 8;
const RECENT = 3;

type Open =
  | { at: "practice"; exam: ExamId; itemId?: string; only?: string[] }
  | { at: "study"; start: { model: string; grade: number } | { script: string } }
  | { at: "past"; id: string }
  | { at: "clip"; id: string }
  | { at: "read"; id: string }
  | { at: "word"; id: string };

/**
 * 홈 — 오늘 할 것을 여는 곳(영어). 맨 위는 오늘의 학습, 그 아래 최근 기록과 갈래마다 한 줄(시험 · 영상 학습 · 읽기 · 회화).
 * 줄의 머리는 하단 탭과 같은 아이콘뿐이고, 차례는 쓰는 대로 바뀐다(lib/home/shelves.ts). 점수·개수·광고는 두지 않는다.
 */
export function HomeTab({ ui, locale, goals }: { ui: UICopy; locale: Locale; goals: LearnGoals }) {
  const [open, setOpen] = useState<Open | null>(null);
  /** 전체 화면을 닫거나 계정에서 기록이 들어올 때마다. */
  const [tick, setTick] = useState(0);
  const again = () => setTick((n) => n + 1);
  const close = () => {
    setOpen(null);
    again();
  };
  useEffect(() => onExamRecords((event) => (event === "synced" ? setTick((n) => n + 1) : undefined)), []);
  useEffect(() => {
    const back = () => (document.visibilityState === "visible" ? setTick((n) => n + 1) : undefined);
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  const [plan, setPlan] = useState<Plan | null>(null);

  const call = (scene?: TutorScene, tutorId = baseId("en")) => sendAppIntent("startCall", { tutorId, ...(scene ? { scene } : {}) });
  const openTask = (task: Task, left: string[]) => {
    switch (task.kind) {
      case "items":
        return setOpen({ at: "practice", exam: task.exam, only: left.length ? left : task.ids });
      case "opic":
        holdOpic(task.question);
        return setOpen({ at: "practice", exam: "opic", itemId: task.question.id });
      case "script":
        return setOpen({ at: "study", start: { model: task.id, grade: task.grade } });
      case "clip":
        return openVideo(task.id);
      case "read":
        return setOpen({ at: "read", id: task.id });
      case "call":
        return call(task.scene);
    }
  };
  const openVideo = (id: string) => {
    openClip(id);
    setOpen({ at: "clip", id });
  };

  const main: ExamId | "none" = goals.exams[0]?.id ?? "none";
  const [order] = useState(() => shelfOrder(main, usedDays(studiedItems(), callTimes())));
  const shelf: Record<Shelf, ReactNode> = {
    exam: <ExamShelf key="exam" ui={ui} locale={locale} goals={goals} plan={plan} tick={tick} onOpen={setOpen} />,
    video: <VideoShelf key="video" ui={ui} locale={locale} goals={goals} plan={plan} onOpen={openVideo} />,
    reading: <ReadShelf key="reading" ui={ui} locale={locale} goals={goals} plan={plan} tick={tick} onOpen={(id) => setOpen({ at: "read", id })} />,
    talk: <TalkShelf key="talk" ui={ui} locale={locale} plan={plan} onCall={call} />,
  };
  const kit = open?.at === "practice" ? KITS[open.exam]! : KITS.opic!;
  const Study = kit.Study;
  return (
    <div className="-mx-2 h-full min-h-0 overflow-y-auto sm:-mx-4" data-home>
      <div className="mx-auto flex max-w-3xl flex-col gap-8 pb-8 pt-2">
        <TodayStudy key={goals.exams.map((one) => one.id).join()} ui={ui} locale={locale} goals={goals} tick={tick} onPlan={setPlan} onOpen={openTask} />
        <Recent ui={ui} locale={locale} tick={tick} onOpen={setOpen} onClip={openVideo} />
        {/* 통화가 없는 앱(iOS 첫 출시)에는 회화 줄도 없다. */}
        {order.filter((id) => id !== "talk" || voiceCallAvailable()).map((id) => shelf[id])}
        <div className="px-4">
          {/* 홈 맨 아래 네이티브 하나. */}
          <NativeAdSlot feedId="home" slotKey="home-end" />
        </div>
      </div>
      {open?.at === "practice" ? <kit.Practice ui={ui} locale={locale} itemId={open.itemId} only={open.only} onClose={close} /> : null}
      {open?.at === "study" && Study ? <Study ui={ui} locale={locale} start={open.start} onClose={close} /> : null}
      {open?.at === "past" ? <kit.Past ui={ui} locale={locale} openId={open.id} onClose={close} /> : null}
      {open?.at === "clip" ? <ScenePlayer start={open.id} ui={ui} locale={locale} onClose={close} /> : null}
      {open?.at === "read" ? <Reader key={open.id} id={open.id} ui={ui} locale={locale} onNext={(id) => setOpen({ at: "read", id })} onClose={close} /> : null}
      {open?.at === "word" ? <SavedWord id={open.id} ui={ui} locale={locale} language="en" onClose={close} /> : null}
    </div>
  );
}

const CARD = "flex shrink-0 snap-start flex-col rounded-2xl bg-surface-raised text-start hover:bg-white/10";

/** 갈래 한 줄 — 아이콘 머리와 옆으로 넘기는 카드들. 보일 것이 없으면 줄도 없다. */
function Row({ icon, name, children }: { icon: LineIconName; name: string; children: ReactNode[] }) {
  if (!children.length) return null;
  return (
    <section data-shelf={icon} className="flex flex-col gap-2">
      <h2 aria-label={name} className="px-4 text-ink"><LineIcon name={icon} /></h2>
      <div className="flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none]">{children}</div>
    </section>
  );
}

/** 카드의 이름 — 한 번 학습했으면 앞에 체크, 글자는 흐리게. */
function Name({ ui, learned, lang, className = "text-ink", children }: { ui: UICopy; learned: boolean; lang?: string; className?: string; children: ReactNode }) {
  return (
    <span className="flex w-full items-start gap-2">
      {learned ? <LearnedMark small label={ui.learnedMark} className="mt-0.5" /> : null}
      <span lang={lang} dir={lang ? "ltr" : "auto"} className={`line-clamp-2 min-w-0 flex-1 text-chat font-bold ${learned ? LEARNED_TEXT : className}`}>{children}</span>
    </span>
  );
}

/** 마지막에 남긴 것 셋 — 모의고사 · 내 스크립트 · 통화 · 본 영상 · 저장한 단어 가운데 새것부터. */
function Recent({ ui, locale, tick, onOpen, onClip }: { ui: UICopy; locale: Locale; tick: number; onOpen: (open: Open) => void; onClip: (id: string) => void }) {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  useEffect(() => {
    let gone = false;
    void loadAttempts().then((list) => gone || setAttempts(list));
    return () => {
      gone = true;
    };
  }, [tick]);
  const calls = useSyncExternalStore(subscribeCalls, readCalls, readCallsOnServer);
  const studied = useStudied();
  const kept = useMemo(() => {
    void tick;
    void studied;
    return { script: [...loadScripts()].sort((a, b) => b.at - a.at)[0], word: loadVocabulary().filter((one) => one.languageCode === "en").sort((a, b) => b.createdAt - a.createdAt)[0], clip: studiedItems().find((one) => one.kind === "clip" && clipOf(one.id)) };
  }, [tick, studied]);
  const mock = attempts.find((one) => one.mock);
  const last = voiceCallAvailable() ? calls.find((one) => one.language === "en") : undefined;
  const rows: { at: number; icon: LineIconName; name: string; sub: string; lang?: string; open: () => void }[] = [
    ...(mock ? [{ at: mock.at, icon: "mock" as const, name: attemptName(ui, mock), sub: studiedDay(mock.at, locale), open: () => onOpen({ at: "past", id: mock.id }) }] : []),
    ...(kept.script ? [{ at: kept.script.at, icon: "script" as const, name: ui.opicMyScript, sub: baseKindName(ui, kept.script.kind), open: () => onOpen({ at: "study", start: { script: kept.script!.id } }) }] : []),
    ...(last ? [{ at: last.updatedAt, icon: "phone" as const, name: ui.callRecordsTitle, sub: last.title, lang: "en", open: () => sendAppIntent("openCall", { id: last.id }) }] : []),
    ...(kept.clip ? [{ at: kept.clip.last, icon: "film" as const, name: ui.homeTabVideo, sub: clipOf(kept.clip.id)!.say, lang: "en", open: () => onClip(kept.clip!.id) }] : []),
    ...(kept.word ? [{ at: kept.word.createdAt, icon: "bookmark" as const, name: ui.vocabSavedTitle, sub: kept.word.word, lang: "en", open: () => onOpen({ at: "word", id: kept.word!.id }) }] : []),
  ];
  return (
    <Row icon="record" name={ui.recentTitle}>
      {rows.sort((a, b) => b.at - a.at).slice(0, RECENT).map((row) => (
        <button key={row.icon} type="button" data-recent={row.icon} onClick={row.open} className={`${CARD} w-42 gap-3 p-4`}>
          <LineIcon name={row.icon} className="size-6 text-slate-300" />
          <span className="flex w-full flex-col gap-0.5">
            <span className="line-clamp-2 text-chat font-bold text-ink">{row.name}</span>
            <span lang={row.lang} dir="auto" className="truncate text-note text-slate-400">{row.sub}</span>
          </span>
        </button>
      ))}
    </Row>
  );
}

type Line = { id: string; label: string; text: string; learned: boolean; open: Open };

/** 고른 시험의 다른 유형 — 유형마다 다음 문제의 글 한 줄, 오픽은 유형마다 스크립트의 첫 문장. 소리로만 나오는 유형은 시험 탭에서. */
function ExamShelf({ ui, locale, goals, plan, tick, onOpen }: { ui: UICopy; locale: Locale; goals: LearnGoals; plan: Plan | null; tick: number; onOpen: (open: Open) => void }) {
  const opic = goals.exams.some((one) => one.id === "opic");
  const [study, setStudy] = useState<Scripts | null>(scriptsNow);
  useEffect(() => {
    if (!opic || study) return;
    let gone = false;
    void loadStudy().then((data) => gone || setStudy(data));
    return () => {
      gone = true;
    };
  }, [opic, study]);
  const studied = useStudied();
  const itemLines = (exam: ItemExam): Line[] => {
    void tick;
    const solved = readSolved(exam);
    const now = plan?.tasks.flatMap((task) => (task.kind === "items" && task.exam === exam ? [task.type] : [])) ?? [];
    return readyGroups(ITEM_GROUPS[exam]).flatMap((group) => group.types).filter((type) => !now.includes(type.id)).flatMap((type): Line[] => {
      const item = pickItem(itemsOf(exam), solved, type.id);
      if (!item) return [];
      const text = isOrder(item) ? item.lead : isChoice(item) && setOf(exam, item) ? (item.hidden ? "" : item.text) : (lineOf(exam, item) ?? "");
      return text ? [{ id: `${exam}:${type.id}`, label: `${exam === "toeic" ? ui.examToeic : ui.examToefl} ${typeName(ITEM_GROUPS[exam], type.id, locale)}`, text, learned: Boolean(studied("item", `${exam}:${item.id}`)), open: { at: "practice", exam, itemId: item.id } }] : [];
    });
  };
  const scriptLines = (): Line[] => {
    const grade = scriptGrade(goalOf(goals, "opic")?.goal);
    const now = plan?.tasks.flatMap((task) => (task.kind === "script" ? [task.of] : [])) ?? [];
    return DRILL_KINDS.filter((kind) => !now.includes(kind)).flatMap((kind): Line[] => {
      const [model] = freshFirst(study?.models.filter((one) => one.kind === kind) ?? [], (one) => Boolean(studied("script", one.id)));
      const line = model?.answers[grade]?.lines[0];
      return model && line ? [{ id: model.id, label: `${ui.examOpic} ${typeName(OPIC_GROUPS, kind, locale)}`, text: fill(line.en, []), learned: Boolean(studied("script", model.id)), open: { at: "study", start: { model: model.id, grade } } }] : [];
    });
  };
  const lists = goals.exams.map((one) => (one.id === "opic" ? scriptLines() : itemLines(one.id)));
  // 시험이 둘 이상이면 하나씩 번갈아.
  const lines = Array.from({ length: Math.max(0, ...lists.map((list) => list.length)) }, (_, at) => lists.flatMap((list) => list[at] ?? [])).flat();
  return (
    <Row icon="cap" name={ui.examTitle}>
      {freshFirst(lines, (line) => line.learned).slice(0, SHOWN).map((line) => (
        <button key={line.id} type="button" data-shelf-item={line.id} onClick={() => onOpen(line.open)} className={`${CARD} min-h-36 w-60 gap-1.5 p-4`}>
          <Name ui={ui} learned={line.learned} className="text-info">{line.label}</Name>
          <span lang="en" dir="ltr" className={`line-clamp-3 text-chat font-semibold leading-relaxed ${line.learned ? LEARNED_TEXT : "text-ink"}`}>{line.text}</span>
        </button>
      ))}
    </Row>
  );
}

function VideoShelf({ ui, locale, goals, plan, onOpen }: { ui: UICopy; locale: Locale; goals: LearnGoals; plan: Plan | null; onOpen: (id: string) => void }) {
  const studied = useStudied();
  const now = plan?.tasks.flatMap((task) => (task.kind === "clip" ? [task.id] : [])) ?? [];
  const clips = clipsFor(goals.exams[0]?.id === "toeic" ? "work" : "daily").filter((clip) => !now.includes(clip.id)).slice(0, SHOWN);
  return (
    <Row icon="film" name={ui.homeTabVideo}>
      {clips.map((clip) => {
        const seen = studied("clip", clip.id);
        return (
          <button key={clip.id} type="button" data-shelf-item={clip.id} onClick={() => onOpen(clip.id)} className={`${CARD} relative w-50 overflow-hidden`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={stillOf(clip.id)} alt="" loading="lazy" className={`aspect-video w-full object-cover ${seen ? "opacity-50" : ""}`} />
            {seen ? <LearnedMark label={ui.learnedMark} className="absolute start-2.5 top-2.5" /> : null}
            <span className="flex w-full flex-col gap-0.5 p-3.5">
              <span lang="en" dir="ltr" className={`line-clamp-2 text-chat font-bold ${seen ? LEARNED_TEXT : "text-ink"}`}>{clip.say}</span>
              {seen ? <span className="text-note text-slate-400">{studiedDay(seen.last, locale)}</span> : null}
            </span>
          </button>
        );
      })}
    </Row>
  );
}

function ReadShelf({ ui, locale, goals, plan, tick, onOpen }: { ui: UICopy; locale: Locale; goals: LearnGoals; plan: Plan | null; tick: number; onOpen: (id: string) => void }) {
  const studied = useStudied();
  void tick;
  const now = plan?.tasks.flatMap((task) => (task.kind === "read" ? [task.id] : [])) ?? [];
  const ids = readsFor(readLevel(goals), goals.exams[0]?.id === "toefl").filter((id) => !now.includes(id)).slice(0, SHOWN);
  return (
    <Row icon="book" name={ui.discoverTypeReading}>
      {ids.map((id) => {
        const part = partOf(id)!;
        const read = studied("read", id);
        return (
          <button key={id} type="button" data-shelf-item={id} onClick={() => onOpen(id)} className={`${CARD} min-h-40 w-60 gap-1 p-4`}>
            <Name ui={ui} learned={Boolean(read)} lang="en">{part.title ?? part.work.title}</Name>
            <span lang="en" dir="ltr" className={`line-clamp-3 text-note leading-relaxed ${read ? LEARNED_TEXT : "text-slate-300"}`}>{part.first}</span>
            {read ? <span className="text-note text-slate-400">{studiedDay(read.last, locale)}</span> : null}
          </button>
        );
      })}
    </Row>
  );
}

/** 상황 카드 — 누르면 기본 튜터와 그 상황으로 바로 통화. 넣어 둔 상황이 없는 앱 언어에서는 튜터마다 한 장. */
function TalkShelf({ ui, locale, plan, onCall }: { ui: UICopy; locale: Locale; plan: Plan | null; onCall: (scene?: TutorScene, tutorId?: string) => void }) {
  const studied = useStudied();
  const tutors = useTutors("en");
  const [scenes, setScenes] = useState<TutorScene[] | null>(null);
  useEffect(() => {
    let gone = false;
    void readyScenesNow(locale).then((list) => gone || setScenes(list));
    return () => {
      gone = true;
    };
  }, [locale]);
  const now = plan?.tasks.flatMap((task) => (task.kind === "call" && task.scene ? [sceneStudyId(task.scene)] : [])) ?? [];
  const cards: { id: string; name: string; last: number | null; call: () => void }[] = scenes?.length
    ? scenes.filter((scene) => !now.includes(sceneStudyId(scene))).slice(0, SHOWN).map((scene) => ({ id: sceneStudyId(scene), name: scene.title, last: studied("scene", sceneStudyId(scene))?.last ?? null, call: () => onCall(scene) }))
    : scenes
      ? tutors.slice(0, SHOWN).map((tutor) => ({ id: tutor.id, name: tutor.name, last: null, call: () => onCall(undefined, tutor.id) }))
      : [];
  return (
    <Row icon="phone" name={ui.homeTabSpeak}>
      {cards.map((card) => (
        <button key={card.id} type="button" data-shelf-item={card.id} onClick={card.call} className={`${CARD} min-h-36 w-40 justify-between gap-3 p-4`}>
          <span className="flex w-full flex-col gap-0.5">
            <Name ui={ui} learned={card.last !== null}>{card.name}</Name>
            {card.last ? <span className="text-note text-slate-400">{studiedDay(card.last, locale)}</span> : null}
          </span>
          <CallCircle />
        </button>
      ))}
    </Row>
  );
}
