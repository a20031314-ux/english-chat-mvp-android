"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { LEARNED_TEXT, LearnedMark, LineIcon, type LineIconName } from "@/components/Controls";
import { GoalScreen } from "@/components/exam/GoalScreen";
import { ItemList } from "@/components/exam/ItemList";
import { ItemPast, ItemPractice, itemNext } from "@/components/exam/ItemPractice";
import { opicKit } from "@/components/exam/opic/OpicExam";
import { ItemFace, OpicFace } from "@/components/exam/QuestionFace";
import { TypeMap } from "@/components/exam/TypeMap";
import { usePremium } from "@/contexts/PremiumContext";
import type { Locale, UICopy } from "@/lib/copy";
import { ITEM_GROUPS, itemsOf, type ItemExam } from "@/lib/exam/items";
import { readyGroups, typeName, type ExamKit, type ExamNext, type ExamScreen } from "@/lib/exam/kit";
import { onExamRecords } from "@/lib/exam/marks";
import { GOALS, goalScore } from "@/lib/exam/points";
import { EXAMS, type ExamId } from "@/lib/exams";
import { readGoals, subscribeGoals } from "@/lib/home/goals";
import { useStudied } from "@/lib/useStudied";

/**
 * 시험 탭 — 시험을 골라 학습하는 곳. 한 화면에 시험마다 이름 · 다음 문제의 첫 화면 · 그 시험의 기능 칸(사용자 2027-01-01 "각 시험 제목- 해당시험의 기능구성이 보이게").
 * 첫 체크에서 고른 시험이 먼저. 시험마다 다른 것은 lib/exam/kit.ts ExamKit 하나로 받는다. 기록은 MY에 있다.
 */

const itemKit = (exam: ItemExam): ExamKit => ({
  groups: ITEM_GROUPS[exam],
  goal: GOALS[exam] && {
    score: () => goalScore(exam),
    Screen: function Screen(props) {
      return <GoalScreen exam={exam} {...props} />;
    },
  },
  next: async () => itemNext(exam),
  List: function List(props) {
    return <ItemList exam={exam} {...props} />;
  },
  Practice: function Practice(props) {
    return <ItemPractice exam={exam} {...props} />;
  },
  Past: function Past(props) {
    return <ItemPast exam={exam} {...props} />;
  },
});

/** 시험 → 내용. 시험을 열 때 여기 한 줄을 더하고 exams.ts의 ready를 켠다. */
export const KITS: Partial<Record<ExamId, ExamKit>> = {
  opic: opicKit,
  toeic: itemKit("toeic"),
  toefl: itemKit("toefl"),
};

type Screen = { at: "practice"; itemId?: string; typeId?: string; back?: Screen } | { at: "goal" } | { at: "types" } | { at: "list"; typeId: string } | { at: "study" } | { at: "mock" };

export function ExamTab({ ui, locale }: { ui: UICopy; locale: Locale }) {
  const goals = useSyncExternalStore(subscribeGoals, readGoals, () => null);
  const mine = goals?.exams.map((one) => one.id) ?? [];
  const exams = EXAMS.filter((one) => one.ready && KITS[one.id]).sort((a, b) => Number(mine.includes(b.id)) - Number(mine.includes(a.id)));
  return (
    <div className="h-full min-h-0 overflow-y-auto px-2">
      <h1 className="sr-only">{ui.examTitle}</h1>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 pb-8 pt-2">
        {exams.map((one) => <ExamPart key={one.id} id={one.id} name={ui[one.name] as string} kit={KITS[one.id]!} ui={ui} locale={locale} />)}
      </div>
    </div>
  );
}

function ExamPart({ id, name, kit, ui, locale }: { id: ExamId; name: string; kit: ExamKit; ui: UICopy; locale: Locale }) {
  const [screen, setScreen] = useState<Screen | null>(null);
  const [next, setNext] = useState<ExamNext | null>(null);
  const [scripts, setScripts] = useState(0);
  // 처음과 전체 화면을 닫을 때마다 다음 문제를 다시 고른다.
  const home = screen === null;
  // 계정에서 기록이 들어오면 다음 문제를 다시 고른다.
  const [arrived, setArrived] = useState(0);
  useEffect(() => onExamRecords((event) => (event === "synced" ? setArrived((n) => n + 1) : undefined)), []);
  useEffect(() => {
    if (!home) return;
    let gone = false;
    void kit.next().then((one) => gone || setNext(one));
    return () => {
      gone = true;
    };
  }, [kit, home, arrived]);
  useEffect(() => {
    let gone = false;
    void kit.amounts?.scripts().then((n) => gone || setScripts(n));
    return () => {
      gone = true;
    };
  }, [kit]);
  const studied = useStudied();
  const seen = Boolean(next && studied("item", `${id}:${next.itemId}`));

  const props: ExamScreen = { ui, locale, onClose: () => setScreen(null) };
  const { goal, List, Practice, Pick, Mock, Study, amounts } = kit;
  const { isPremium } = usePremium();
  const groups = readyGroups(kit.groups);
  const item = id === "opic" ? undefined : itemsOf(id).find((one) => one.id === next?.itemId);
  const count = (text: string, n: number) => (n ? text.replace("{n}", String(n)) : "");
  const cells = [
    ...(goal ? [<Cell key="goal" mark="goal" icon="flag" tone="text-menu-orange" label={ui.examGoal.replace("{n}", String(goal.score()))} onClick={() => setScreen({ at: "goal" })} />] : []),
    <Cell key="types" mark="types" icon="types" tone="text-menu-violet" label={ui.examTypes} amount={count(ui.examTypesN, groups.flatMap((group) => group.types).length)} onClick={() => setScreen({ at: "types" })} />,
    ...(Study ? [<Cell key="study" mark="study" icon="script" tone="text-menu-sky" label={ui.examStudy} amount={count(ui.examScriptsN, scripts)} onClick={() => setScreen({ at: "study" })} />] : []),
    ...(Mock ? [<Cell key="mock" mark="mock" icon="mock" tone="text-menu-orange" label={ui.examMock} amount={count(ui.examMocksN, amounts?.mocks ?? 0)} locked={Boolean(kit.locks) && !isPremium} onClick={() => setScreen({ at: "mock" })} />] : []),
  ];
  return (
    <section data-exam={id} className="flex flex-col gap-3">
      <h2 className="px-2 text-focus font-bold text-ink">{name}</h2>
      {next ? (
        <button type="button" data-exam-next={next.itemId} onClick={() => setScreen({ at: "practice", itemId: next.itemId })} className="flex w-full flex-col gap-4 rounded-2xl bg-surface-raised p-5 text-start hover:bg-white/10">
          <span className="flex items-center gap-2">
            {seen ? <LearnedMark small label={ui.learnedMark} /> : null}
            <span dir="auto" className={`text-chat font-bold ${seen ? LEARNED_TEXT : "text-info"}`}>{typeName(kit.groups, next.typeId, locale)}</span>
          </span>
          {id !== "opic" && item ? <ItemFace exam={id} item={item} /> : <OpicFace />}
        </button>
      ) : null}
      <div className={`grid gap-3 ${cells.length === 3 ? "grid-cols-3" : cells.length === 2 ? "grid-cols-2" : ""}`}>{cells}</div>
      {screen?.at === "goal" && goal ? <goal.Screen {...props} /> : null}
      {screen?.at === "types" && Pick ? <Pick {...props} /> : null}
      {screen?.at === "types" && !Pick ? <TypeMap {...props} groups={groups} onPick={(typeId) => setScreen({ at: "list", typeId })} /> : null}
      {screen?.at === "list" && List ? <List {...props} typeId={screen.typeId} onPick={(itemId) => setScreen({ at: "practice", itemId, typeId: screen.typeId, back: screen })} onClose={() => setScreen({ at: "types" })} /> : null}
      {screen?.at === "practice" ? <Practice {...props} itemId={screen.itemId} typeId={screen.typeId} onClose={() => setScreen(screen.back ?? null)} /> : null}
      {screen?.at === "study" && Study ? <Study {...props} /> : null}
      {screen?.at === "mock" && Mock ? <Mock {...props} /> : null}
    </section>
  );
}

/** 시험 하나의 기능 칸 — 아이콘 · 이름 · 몇 개인지(사용자 2027-01-01 "문제몇개, 모의고사 등등이 보이게"). 유료면 모서리에 자물쇠. */
function Cell({ mark, icon, tone, label, amount, locked = false, onClick }: { mark: string; icon: LineIconName; tone: string; label: ReactNode; amount?: string; locked?: boolean; onClick: () => void }) {
  return (
    <button type="button" data-exam-row={mark} onClick={onClick} className="relative flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl bg-surface-raised px-2 py-3 text-center hover:bg-white/10">
      <LineIcon name={icon} className={`mb-1 size-8 ${tone}`} />
      <span dir="auto" className="text-chat font-bold text-ink">{label}</span>
      {amount ? <span dir="auto" className="text-note text-slate-400">{amount}</span> : null}
      {locked ? <LineIcon name="lock" className="absolute end-2.5 top-2.5 size-4 text-warn" /> : null}
    </button>
  );
}
