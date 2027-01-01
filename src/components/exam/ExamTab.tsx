"use client";

import { useEffect, useState } from "react";
import { ACT_BUTTON, CALL_BUTTON, LineIcon, MenuCard, MenuCards, type LineIconName } from "@/components/Controls";
import { GoalScreen } from "@/components/exam/GoalScreen";
import { ItemPast, ItemPractice, itemNext } from "@/components/exam/ItemPractice";
import { opicKit } from "@/components/exam/opic/OpicExam";
import { TypeMap } from "@/components/exam/TypeMap";
import { purchasesAvailable } from "@/lib/platform";
import { usePremium } from "@/contexts/PremiumContext";
import type { Locale, UICopy } from "@/lib/copy";
import { ITEM_GROUPS, type ItemExam } from "@/lib/exam/items";
import { readyGroups, typeName, type ExamKit, type ExamNext, type ExamScreen } from "@/lib/exam/kit";
import { onExamRecords } from "@/lib/exam/marks";
import { GOALS, goalScore } from "@/lib/exam/points";
import { EXAMS, type ExamId } from "@/lib/exams";

/**
 * 시험 탭 — 첫 화면의 카드로 시험을 고르면, 그 시험의 화면에 지금 풀 문제 · 목표 범위(TOEIC) · 유형별 학습 · 스크립트(오픽) · 실전 모의고사 · 기록.
 * 시험마다 다른 것은 lib/exam/kit.ts ExamKit 하나로 받는다. 이 첫 화면과 모의고사에는 광고가 없다.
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
const isOpen = (id: ExamId) => Boolean(KITS[id] && EXAMS.find((exam) => exam.id === id)?.ready);

type Screen = { at: "practice"; itemId?: string; typeId?: string } | { at: "goal" } | { at: "types" } | { at: "study" } | { at: "mock" } | { at: "past" };

const CARD: Record<ExamId, { icon: LineIconName; tone: "sky" | "violet" | "orange" }> = {
  opic: { icon: "mic", tone: "sky" },
  toeic: { icon: "work", tone: "violet" },
  toefl: { icon: "book", tone: "orange" },
};

/** 첫 화면은 시험마다 큰 카드 하나(사용자 2026-12-31), 누르면 그 시험의 화면. */
export function ExamTab({ ui, locale }: { ui: UICopy; locale: Locale }) {
  const [exam, setExam] = useState<ExamId | null>(null);
  const kit = exam && isOpen(exam) ? KITS[exam] : undefined;
  const name = (id: ExamId) => ui[EXAMS.find((one) => one.id === id)!.name] as string;
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-2">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col pb-4 pt-2">
        {exam && kit ? (
          <>
            <header className="flex min-h-13 items-center pb-1">
              <button type="button" data-exam-back aria-label={ui.guideClose} title={ui.guideClose} onClick={() => setExam(null)} className="grid size-11 shrink-0 place-items-center text-ink">
                <LineIcon name="back" />
              </button>
              <h1 className="text-heading font-bold text-ink">{name(exam)}</h1>
            </header>
            <ExamHome key={exam} kit={kit} ui={ui} locale={locale} />
          </>
        ) : (
          <>
            <h1 className="sr-only">{ui.examTitle}</h1>
            <div className="grid grid-cols-3 gap-3">
              {EXAMS.filter((one) => isOpen(one.id)).map((one) => (
                <MenuCard key={one.id} data-exam={one.id} size="square" {...CARD[one.id]} label={name(one.id)} onClick={() => setExam(one.id)} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ExamHome({ kit, ui, locale }: { kit: ExamKit; ui: UICopy; locale: Locale }) {
  const [screen, setScreen] = useState<Screen | null>(null);
  const [next, setNext] = useState<ExamNext | null>(null);
  // 처음과 전체 화면을 닫을 때마다 다음 문제를 다시 고른다.
  const home = screen === null;
  // 계정에서 기록이 들어오면 다음 문제와 기록를 다시 읽는다.
  const [arrived, setArrived] = useState(0);
  useEffect(() => onExamRecords((event) => (event === "synced" ? setArrived((n) => n + 1) : undefined)), []);
  useEffect(() => {
    if (!home) return;
    let gone = false;
    void kit.next().then((one) => {
      if (!gone) setNext(one);
    });
    return () => {
      gone = true;
    };
  }, [kit, home, arrived]);

  const props: ExamScreen = { ui, locale, onClose: () => setScreen(null) };
  const { goal, Practice, Pick, Mock, Study, Past } = kit;
  const { isPremium } = usePremium();
  const locked = Boolean(kit.locks) && !isPremium;
  const back = screen?.at === "practice" && screen.typeId ? () => setScreen({ at: "types" }) : props.onClose;
  return (
    <>
      <MenuCards>
        {next ? (
          <button
            type="button"
            data-exam-next={next.itemId}
            onClick={() => setScreen({ at: "practice", itemId: next.itemId })}
            className="flex max-h-80 w-full shrink-0 grow flex-col gap-3 rounded-2xl bg-surface-raised p-5 text-start"
          >
            <span className={next.text ? "max-w-full truncate text-note text-slate-400" : "text-heading font-semibold text-ink"}>{ui.examItemOf.replace("{type}", typeName(kit.groups, next.typeId, locale))}</span>
            {next.text ? <span lang="en" dir="ltr" className="line-clamp-4 whitespace-pre-line text-title font-semibold leading-relaxed text-ink">{next.text}</span> : null}
            <span className={`mt-auto ${next.text === undefined ? CALL_BUTTON : ACT_BUTTON}`}>{next.text === undefined ? ui.examListen : ui.lessonToQuiz}</span>
          </button>
        ) : null}
        {goal ? <MenuCard data-exam-row="goal" icon="flag" tone="orange" label={ui.examGoal.replace("{n}", String(goal.score()))} onClick={() => setScreen({ at: "goal" })} /> : null}
        <MenuCard data-exam-row="types" icon="types" tone="sky" label={ui.examTypes} onClick={() => setScreen({ at: "types" })} />
        {Study ? <MenuCard data-exam-row="study" icon="script" tone="violet" label={ui.examStudy} onClick={() => setScreen({ at: "study" })} /> : null}
        {/* 모의고사 화면이 있는 시험에만. 요금제를 팔지 않는 앱(platform.ts)에서는 구독해야 열리는 것을 보이지 않는다. */}
        {Mock && !(locked && !purchasesAvailable()) ? <MenuCard data-exam-row="mock" icon="mock" tone="orange" label={ui.examMock} locked={locked} onClick={() => setScreen({ at: "mock" })} /> : null}
        <MenuCard data-exam-row="past" icon="record" tone="gray" size="small" label={ui.examPast} onClick={() => setScreen({ at: "past" })} />
      </MenuCards>
      {screen?.at === "goal" && goal ? <goal.Screen {...props} /> : null}
      {screen?.at === "types" && Pick ? <Pick {...props} /> : null}
      {screen?.at === "types" && !Pick ? <TypeMap {...props} groups={readyGroups(kit.groups)} onPick={(typeId) => setScreen({ at: "practice", typeId })} /> : null}
      {screen?.at === "practice" ? <Practice {...props} itemId={screen.itemId} typeId={screen.typeId} onClose={back} /> : null}
      {screen?.at === "study" && Study ? <Study {...props} /> : null}
      {screen?.at === "mock" && Mock ? <Mock {...props} /> : null}
      {screen?.at === "past" ? <Past {...props} /> : null}
    </>
  );
}
