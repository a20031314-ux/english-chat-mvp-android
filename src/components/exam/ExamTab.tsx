"use client";

import { useEffect, useState } from "react";
import { ACT_BUTTON, CALL_BUTTON, MenuCard, MenuCards, ViewTabs } from "@/components/Controls";
import { ItemPast, ItemPractice, itemNext } from "@/components/exam/ItemPractice";
import { opicKit } from "@/components/exam/opic/OpicExam";
import { TypeMap } from "@/components/exam/TypeMap";
import { usePremium } from "@/contexts/PremiumContext";
import type { Locale, UICopy } from "@/lib/copy";
import { ITEM_GROUPS, type ItemExam } from "@/lib/exam/items";
import { readyGroups, typeName, type ExamKit, type ExamNext, type ExamScreen } from "@/lib/exam/kit";
import { onExamRecords } from "@/lib/exam/marks";
import { EXAMS, readExam, saveExam, type ExamId } from "@/lib/exams";

/**
 * 시험 탭 — 위에서 시험을 고르고, 한 화면에 지금 풀 문제 · 유형별 학습 · 스크립트(오픽) · 실전 모의고사 · 기록.
 * 시험마다 다른 것은 lib/exam/kit.ts ExamKit 하나로 받는다. 이 첫 화면과 모의고사에는 광고가 없다.
 */

const itemKit = (exam: ItemExam): ExamKit => ({
  groups: ITEM_GROUPS[exam],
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

type Screen = { at: "practice"; itemId?: string; typeId?: string } | { at: "types" } | { at: "many" } | { at: "study" } | { at: "mock" } | { at: "past" };

export function ExamTab({ ui, locale }: { ui: UICopy; locale: Locale }) {
  const [exam, setExam] = useState<ExamId>(() => {
    const last = readExam();
    return last && isOpen(last) ? last : (EXAMS.find((one) => isOpen(one.id))?.id ?? "opic");
  });
  const pick = (id: ExamId) => {
    setExam(id);
    saveExam(id);
  };
  const kit = isOpen(exam) ? KITS[exam] : undefined;
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-2">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col pb-4">
        <div className="flex flex-1 flex-col gap-4">
          <ViewTabs
            big
            mark="exam"
            label={ui.examTitle}
            value={exam}
            tabs={EXAMS.filter((one) => isOpen(one.id)).map((one) => ({ id: one.id, name: ui[one.name] as string }))}
            onPick={pick}
          />
          {kit ? <ExamHome key={exam} kit={kit} ui={ui} locale={locale} /> : null}
        </div>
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
  const { Practice, Pick, Mock, Study, Past } = kit;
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
            <span className={`mt-auto ${next.text ? ACT_BUTTON : CALL_BUTTON}`}>{next.text ? ui.lessonToQuiz : ui.examListen}</span>
          </button>
        ) : null}
        <MenuCard data-exam-row="types" icon="types" tone="sky" label={ui.examTypes} onClick={() => setScreen({ at: "types" })} />
        {Study ? <MenuCard data-exam-row="study" icon="script" tone="violet" label={ui.examStudy} onClick={() => setScreen({ at: "study" })} /> : null}
        {/* 모의고사 화면이 있는 시험에만 생긴다. */}
        {Mock ? <MenuCard data-exam-row="mock" icon="mock" tone="orange" label={ui.examMock} locked={locked} onClick={() => setScreen({ at: "mock" })} /> : null}
        <MenuCard data-exam-row="past" icon="record" tone="gray" size="small" label={ui.examPast} onClick={() => setScreen({ at: "past" })} />
      </MenuCards>
      {screen?.at === "types" ? <TypeMap {...props} groups={readyGroups(kit.groups)} onPick={(typeId) => setScreen({ at: "practice", typeId })} onMany={Pick ? () => setScreen({ at: "many" }) : undefined} locked={locked} /> : null}
      {screen?.at === "many" && Pick ? <Pick {...props} onClose={() => setScreen({ at: "types" })} /> : null}
      {screen?.at === "practice" ? <Practice {...props} itemId={screen.itemId} typeId={screen.typeId} onClose={back} /> : null}
      {screen?.at === "study" && Study ? <Study {...props} onPractice={(typeId) => setScreen({ at: "practice", typeId })} /> : null}
      {screen?.at === "mock" && Mock ? <Mock {...props} /> : null}
      {screen?.at === "past" ? <Past {...props} /> : null}
    </>
  );
}
