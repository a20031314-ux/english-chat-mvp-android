"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ItemPast, ItemPractice, itemNext } from "@/components/exam/ItemPractice";
import { opicKit } from "@/components/exam/opic/OpicExam";
import { TypeMap } from "@/components/exam/TypeMap";
import { TabTitle } from "@/components/TabIcons";
import { usePremium } from "@/contexts/PremiumContext";
import type { Locale, UICopy } from "@/lib/copy";
import { ITEM_GROUPS, type ItemExam } from "@/lib/exam/items";
import { readyGroups, typeName, type ExamKit, type ExamNext, type ExamScreen } from "@/lib/exam/kit";
import { onExamRecords } from "@/lib/exam/marks";
import { EXAMS, readExam, saveExam, type ExamId } from "@/lib/exams";
import { upcomingShown } from "@/lib/platform";

const noSubscribe = () => () => {};

/**
 * 시험 탭 — 위에서 시험을 고르고, 한 화면에 지금 풀 문제 · 유형 골라 풀기 · 스크립트 공부(오픽) · 실전 모의고사 · 지난 결과.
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
    <div className="tb-panel flex h-full min-h-0 flex-col overflow-hidden rounded-2xl">
      <header className="flex shrink-0 items-center border-b border-line px-4 py-3">
        <TabTitle tab="exam" label={ui.examTitle} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          <div role="radiogroup" aria-label={ui.examTitle} className="grid grid-cols-3 gap-2">
            {EXAMS.map((one) => {
              const ready = isOpen(one.id);
              const on = one.id === exam && ready;
              return (
                <button
                  key={one.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  data-exam={one.id}
                  disabled={!ready}
                  onClick={() => pick(one.id)}
                  className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-2xl border px-2 ${on ? "border-platinum bg-platinum text-canvas" : ready ? "border-line bg-surface text-ink hover:bg-white/5" : "border-dashed border-line text-slate-400"}`}
                >
                  <span className="max-w-full truncate text-title font-semibold">{ui[one.name] as string}</span>
                  {ready ? null : <span className="text-meta">{ui.examSoon}</span>}
                </button>
              );
            })}
          </div>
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
  // 계정에서 기록이 들어오면 다음 문제와 지난 결과를 다시 읽는다.
  const [arrived, setArrived] = useState(0);
  useEffect(() => onExamRecords((event) => (event === "synced" ? setArrived((n) => n + 1) : undefined)), []);
  // iOS는 준비 중인 유형을 보이지 않는다(platform.ts upcomingShown).
  const upcoming = useSyncExternalStore(noSubscribe, upcomingShown, () => true);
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
      {next ? (
        <button
          type="button"
          data-exam-next={next.itemId}
          onClick={() => setScreen({ at: "practice", itemId: next.itemId })}
          className="flex w-full flex-col gap-3 rounded-2xl border border-line bg-surface p-5 text-start hover:bg-white/5"
        >
          <span className={next.text ? "max-w-full truncate text-note text-slate-400" : "text-heading font-semibold text-ink"}>{ui.examItemOf.replace("{type}", typeName(kit.groups, next.typeId, locale))}</span>
          {next.text ? <span lang="en" dir="ltr" className="line-clamp-4 whitespace-pre-line text-title font-semibold leading-relaxed text-ink">{next.text}</span> : null}
          <span className="mt-1 flex min-h-11 items-center justify-center self-stretch rounded-full bg-platinum px-5 text-chat font-semibold text-canvas">{next.text ? ui.lessonToQuiz : ui.examListen}</span>
        </button>
      ) : null}
      <div className="flex flex-col gap-2">
        <Row mark="types" label={ui.examTypes} onClick={() => setScreen({ at: "types" })} />
        {Study ? <Row mark="study" label={ui.examStudy} onClick={() => setScreen({ at: "study" })} /> : null}
        {/* 모의고사 화면이 있는 시험에만 줄이 생긴다. */}
        {Mock ? <Row mark="mock" label={ui.examMock} locked={locked} onClick={() => setScreen({ at: "mock" })} /> : null}
        <Row mark="past" label={ui.examPast} onClick={() => setScreen({ at: "past" })} />
      </div>
      {screen?.at === "types" ? <TypeMap {...props} groups={upcoming ? kit.groups : readyGroups(kit.groups)} onPick={(typeId) => setScreen({ at: "practice", typeId })} onMany={Pick ? () => setScreen({ at: "many" }) : undefined} locked={locked} /> : null}
      {screen?.at === "many" && Pick ? <Pick {...props} onClose={() => setScreen({ at: "types" })} /> : null}
      {screen?.at === "practice" ? <Practice {...props} itemId={screen.itemId} typeId={screen.typeId} onClose={back} /> : null}
      {screen?.at === "study" && Study ? <Study {...props} onPractice={(typeId) => setScreen({ at: "practice", typeId })} /> : null}
      {screen?.at === "mock" && Mock ? <Mock {...props} /> : null}
      {screen?.at === "past" ? <Past {...props} /> : null}
    </>
  );
}

function Row({ mark, label, locked = false, onClick }: { mark: string; label: string; /** 유료 — ›자리에 자물쇠. */ locked?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      data-exam-row={mark}
      onClick={onClick}
      className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-5 text-start text-ink hover:bg-white/5"
    >
      <span className="min-w-0 flex-1 truncate text-chat font-semibold">{label}</span>
      {locked ? <span aria-hidden className="shrink-0 text-body">🔒</span> : <span aria-hidden className="shrink-0 text-title text-slate-400 rtl:rotate-180">›</span>}
    </button>
  );
}
