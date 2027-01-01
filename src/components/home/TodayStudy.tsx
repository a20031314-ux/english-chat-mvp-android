"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LEARNED_TEXT, LearnedMark, LineIcon, ViewTabs, type LineIconName } from "@/components/Controls";
import { faceIcon, ItemFace, OpicFace } from "@/components/exam/QuestionFace";
import { usePremium } from "@/contexts/PremiumContext";
import type { Locale, UICopy } from "@/lib/copy";
import { ITEM_GROUPS, itemsOf } from "@/lib/exam/items";
import { typeName } from "@/lib/exam/kit";
import { OPIC_GROUPS } from "@/lib/exam/opic/kit";
import { EXAMS, type ExamId } from "@/lib/exams";
import type { LearnGoals } from "@/lib/home/goals";
import { callTimes, planFor, unfinished } from "@/lib/home/plan";
import { doneAt, leftIds, turnOf, type Done, type Plan, type PlanKey, type Task } from "@/lib/home/today";
import { loadPiece, partOf } from "@/lib/reading/reading";
import { clipOf, stillOf } from "@/lib/scenes/scenes";
import { baseId } from "@/lib/tutors/myTutors";
import { useTutors } from "@/lib/tutors/useTutors";
import { useStudied } from "@/lib/useStudied";

const WORDS_A_MINUTE = 150;
const CALL_MINUTES = 5;

/**
 * 오늘의 학습 — 카드 하나에 할 것 하나, 옆으로 넘긴다(사용자 2027-01-01 "카드로 묶고 가로로 배치해줘").
 * 카드에는 그 첫 화면(문제 · 그림 · 문장)과 분량만. 마친 카드는 초록 체크와 흐린 글자, 다음 카드로 저절로 넘어간다.
 */
export function TodayStudy({ ui, locale, goals, tick, onPlan, onOpen }: { ui: UICopy; locale: Locale; goals: LearnGoals; /** 화면을 닫고 돌아올 때마다 바뀐다. */ tick: number; /** 지금 보이는 계획 — 아래 칸에서 같은 것을 뺀다. */ onPlan: (plan: Plan) => void; /** left = 아직 안 푼 문제. */ onOpen: (task: Task, left: string[]) => void }) {
  const { isPremium } = usePremium();
  const studied = useStudied();
  const exams = goals.exams.map((one) => one.id);
  const [key, setKey] = useState<PlanKey>(() => turnOf(exams, unfinished) ?? "none");
  const [held, setHeld] = useState<{ key: PlanKey; plan: Plan } | null>(null);
  const plan = held?.key === key ? held.plan : null;
  useEffect(() => {
    let gone = false;
    void planFor(key, goals, locale, isPremium).then((next) => {
      if (gone) return;
      setHeld({ key, plan: next });
      onPlan(next);
    });
    return () => {
      gone = true;
    };
  }, [key, goals, locale, isPremium, tick, onPlan]);

  const done: Done = { studied, calls: callTimes() };
  const ends = plan?.tasks.map((task) => doneAt(plan, task, done) !== null) ?? [];
  const first = ends.indexOf(false);

  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  // 처음과, 카드 하나를 마치고 돌아왔을 때 — 다음에 할 카드로.
  const shown = useRef<PlanKey | null>(null);
  useEffect(() => {
    const row = box.current;
    const card = row?.children[Math.max(0, first)];
    if (!row || !card || held?.key !== key) return;
    const [a, b] = [card.getBoundingClientRect(), row.getBoundingClientRect()];
    const left = Math.round(getComputedStyle(row).direction === "rtl" ? a.right - b.right + 16 : a.left - b.left - 16);
    // 1 픽셀만 뒤로 밀어도 자리 맞춤이 앞 카드로 넘긴다 — 이미 그 자리면 두지 않는다.
    if (Math.abs(left) > 1) row.scrollBy({ left, behavior: shown.current === key ? "smooth" : "auto" });
    shown.current = key;
  }, [held, key, first]);
  const onScroll = () => {
    const row = box.current!;
    const middle = (one: Element) => one.getBoundingClientRect().left + one.getBoundingClientRect().width / 2;
    const far = [...row.children].map((card) => Math.abs(middle(card) - middle(row)));
    setAt(Math.max(0, far.indexOf(Math.min(...far))));
  };

  return (
    <section data-today={key}>
      <div className="flex min-h-11 items-center gap-3 px-4">
        <h1 className="flex flex-1 items-center gap-3 text-focus font-bold text-ink">
          {ui.notebookToday}
          {plan && first < 0 ? <LearnedMark label={ui.learnedMark} /> : null}
        </h1>
        {exams.length > 1 ? <ViewTabs<PlanKey> mark="today-exam" label={ui.examTitle} value={key} tabs={EXAMS.filter((exam) => exams.includes(exam.id)).map((exam) => ({ id: exam.id, name: ui[exam.name] as string }))} onPick={setKey} /> : null}
      </div>
      <div ref={box} key={key} onScroll={onScroll} className="mt-3 flex min-h-80 snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none]">
        {plan?.tasks.map((task, index) => <TaskCard key={index} ui={ui} locale={locale} task={task} done={ends[index]!} onOpen={() => onOpen(task, task.kind === "items" ? leftIds(plan, task, done) : [])} />)}
      </div>
      <div aria-hidden className="mt-4 flex h-4 items-center justify-center gap-2">
        {ends.map((end, index) => (end ? <span key={index} className="grid size-4 place-items-center rounded-full bg-good text-canvas"><LineIcon name="check" className="size-3" /></span> : <span key={index} className={`h-2 rounded-full ${index === at ? "w-6 bg-white" : "w-2 bg-slate-400"}`} />))}
      </div>
    </section>
  );
}

/** 읽는 데 걸리는 분 — 글을 받은 뒤에. */
function useReadMinutes(id: string | null): number | null {
  const [minutes, setMinutes] = useState<number | null>(null);
  useEffect(() => {
    if (!id) return;
    let gone = false;
    loadPiece(id).then(
      (piece) => gone || setMinutes(Math.max(1, Math.round(piece.ps.flat().reduce((sum, line) => sum + line.t.split(" ").length, 0) / WORDS_A_MINUTE))),
      () => undefined,
    );
    return () => {
      gone = true;
    };
  }, [id]);
  return minutes;
}

const nameOfExam = (ui: UICopy, id: ExamId) => ui[EXAMS.find((exam) => exam.id === id)!.name] as string;

function TaskCard({ ui, locale, task, done, onOpen }: { ui: UICopy; locale: Locale; task: Task; done: boolean; onOpen: () => void }) {
  const minutes = (n: number) => ui.planMinutes.replace("{n}", String(n));
  const readMinutes = useReadMinutes(task.kind === "read" ? task.id : null);
  const tutor = useTutors("en").find((one) => one.id === baseId("en"));
  let icon: LineIconName;
  let name: string;
  let amount = "";
  let face: ReactNode;
  switch (task.kind) {
    case "items": {
      const item = itemsOf(task.exam).find((one) => one.id === task.ids[0])!;
      icon = faceIcon(task.exam, item);
      name = `${nameOfExam(ui, task.exam)} ${typeName(ITEM_GROUPS[task.exam], task.type, locale)}`;
      amount = ui.taskItems.replace("{n}", String(task.ids.length));
      face = <ItemFace exam={task.exam} item={item} />;
      break;
    }
    case "opic":
      icon = "mic";
      name = `${ui.examOpic} ${typeName(OPIC_GROUPS, task.question.kind, locale)}`;
      amount = ui.taskItems.replace("{n}", "1");
      face = <OpicFace />;
      break;
    case "script":
      icon = "script";
      name = `${ui.examOpic} ${ui.examStudy}`;
      amount = ui.taskLines.replace("{n}", String(task.count));
      face = <span lang="en" dir="ltr" className="flex flex-col gap-3 text-title font-semibold leading-relaxed text-ink">{task.lines.map((line) => <span key={line} className="line-clamp-3">{line}</span>)}</span>;
      break;
    case "clip":
      icon = "film";
      name = clipOf(task.id)!.say;
      amount = minutes(1);
      // eslint-disable-next-line @next/next/no-img-element
      face = <img src={stillOf(task.id)} alt="" className="aspect-[4/3] w-full rounded-xl object-cover" />;
      break;
    case "read": {
      const part = partOf(task.id)!;
      icon = "book";
      name = part.title ?? part.work.title;
      amount = readMinutes ? minutes(readMinutes) : "";
      face = <span lang="en" dir="ltr" className="line-clamp-8 font-serif text-title leading-relaxed text-ink">{part.first}</span>;
      break;
    }
    case "call":
      icon = "phone";
      name = ui.homeTabCall;
      amount = minutes(CALL_MINUTES);
      face = (
        <span className="flex flex-1 flex-col justify-between gap-6">
          <span className="flex flex-col gap-2">
            <span className="text-focus font-bold text-ink"><bdi>{tutor?.name}</bdi></span>
            {task.scene ? <span dir="auto" className="text-title text-slate-300">{task.scene.title}</span> : null}
          </span>
          <CallCircle big />
        </span>
      );
  }
  return (
    <button type="button" data-today-task={task.kind} data-today-done={done} onClick={onOpen} className="flex w-[82%] max-w-sm shrink-0 snap-start flex-col gap-4 rounded-2xl bg-surface-raised p-5 text-start hover:bg-white/10">
      <span className="flex w-full items-center gap-3">
        {done ? <LearnedMark label={ui.learnedMark} /> : <LineIcon name={icon} className="size-6 text-info" />}
        <span dir="auto" className={`min-w-0 flex-1 truncate text-chat font-bold ${done ? LEARNED_TEXT : "text-info"}`}>{name}</span>
        {amount ? <span className="shrink-0 text-note font-semibold text-slate-300">{amount}</span> : null}
      </span>
      <span className={`flex w-full flex-1 flex-col ${done ? "opacity-45" : ""}`}>{face}</span>
    </button>
  );
}

/** 누르면 전화가 걸리는 카드의 표시 — 카드가 버튼이라 그림만. */
export function CallCircle({ big = false }: { big?: boolean }) {
  return <span aria-hidden className={`grid place-items-center rounded-full bg-call text-white ${big ? "size-14" : "size-11"}`}><LineIcon name="phone" className={big ? "size-7" : "size-5"} /></span>;
}
