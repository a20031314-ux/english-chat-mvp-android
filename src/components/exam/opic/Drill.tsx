"use client";

import { useState } from "react";
import { ACT_BUTTON, BottomBar, CheckRow, LineIcon, ViewTabs } from "@/components/Controls";
import { baseKindName } from "@/components/exam/opic/Result";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import type { UICopy } from "@/lib/copy";
import { TOPICS } from "@/lib/exam/opic/bank";
import { DRILL_COUNTS, DRILL_KINDS, drillPool, type DrillKind, type DrillPick } from "@/lib/exam/opic/drill";
import type { Level } from "@/lib/exam/opic/question";
import { TOPIC_NAME } from "@/lib/exam/opic/survey";
import type { Weights } from "@/lib/exam/opic/mock";

/** 오픽 유형별 학습 — 유형은 처음부터, 주제는 누르면 펼쳐진다. 하나만 골라 한 문항이면 무료, 그 밖은 유료(끝에 자물쇠). */

const flipped = <T,>(list: readonly T[], one: T): T[] => (list.includes(one) ? list.filter((item) => item !== one) : [...list, one]);

type TopicKind = "survey" | "surprise";

export function DrillSetup({ ui, start, level, weights, locked, single, onOne, onNext }: { ui: UICopy; start: DrillPick; level: Level; weights: Weights; /** 여럿 고르기가 잠겼나(무료). */ locked: boolean; /** 유형 하나만 고른다 — 여럿 고르기를 살 수 없는 앱(platform.ts purchasesAvailable). */ single: boolean; onOne: (kind: DrillKind) => void; onNext: (pick: DrillPick) => void }) {
  const has = (part: Partial<DrillPick>) => drillPool({ mode: "only", kinds: [], topics: [], count: 1, ...part }, level, weights).length > 0;
  const kinds = DRILL_KINDS.filter((kind) => has({ kinds: [kind] }));
  const topics = TOPICS.filter((topic) => has({ topics: [topic.id] }));
  const [kept, setPick] = useState<DrillPick>(single ? { mode: "only", kinds: start.kinds.slice(0, 1), topics: [], count: 1 } : start);
  // 이 난이도의 시험에 없는 유형·주제는 보이지 않고, 골라 뒀어도 세지 않는다.
  const pick: DrillPick = { ...kept, kinds: kept.kinds.filter((kind) => kinds.includes(kind)), topics: kept.topics.filter((id) => topics.some((topic) => topic.id === id)) };
  const [open, setOpen] = useState<TopicKind | null>(null);
  const chosen = pick.kinds.length + pick.topics.length > 0;
  const one = pick.mode === "only" && pick.count === 1 && pick.kinds.length === 1 && !pick.topics.length ? pick.kinds[0]! : null;
  return (
    <>
      <div role="group" aria-label={ui.examTypes}>
        {kinds.map((kind) => (
          <CheckRow key={kind} data-drill={kind} label={baseKindName(ui, kind)} on={pick.kinds.includes(kind)} onClick={() => setPick({ ...pick, kinds: single ? [kind] : flipped(pick.kinds, kind) })} />
        ))}
      </div>
      {single ? null : <div>
        {(["survey", "surprise"] as const).map((kind) => (
          <div key={kind} className="border-b border-line last:border-b-0">
            <button type="button" data-drill-open={kind} aria-expanded={open === kind} onClick={() => setOpen(open === kind ? null : kind)} className="flex min-h-14 w-full items-center gap-3 text-start text-chat font-semibold text-ink">
              <span className="min-w-0 flex-1">{kind === "survey" ? ui.opicDrillSurvey : ui.opicDrillSurprise}</span>
              <LineIcon name="down" className={`size-5 text-slate-400 ${open === kind ? "rotate-180" : ""}`} />
            </button>
            {open === kind ? (
              <div className="pb-4 ps-4">
                {topics.filter((topic) => topic.kind === kind).map((topic) => (
                  <CheckRow key={topic.id} data-drill={topic.id} label={ui[TOPIC_NAME[topic.id]!] as string} on={pick.topics.includes(topic.id)} onClick={() => setPick({ ...pick, topics: flipped(pick.topics, topic.id) })} />
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>}
      {chosen && !single ? <CheckRow data-drill="except" label={ui.opicDrillExcept} on={pick.mode === "except"} onClick={() => setPick({ ...pick, mode: pick.mode === "except" ? "only" : "except" })} /> : null}
      {/* 유형을 고르는 화면 맨 아래 네이티브 하나(유형 구조도와 같은 자리). */}
      <NativeAdSlot feedId="exam-types" slotKey="exam-types-end" spaced />
      <BottomBar>
        {single ? null : <div className="flex items-center gap-4 pb-3">
          <span className="min-w-0 flex-1 text-note text-slate-400">{ui.opicDrillCount}</span>
          <ViewTabs mark="drill-count" label={ui.opicDrillCount} value={String(pick.count)} tabs={DRILL_COUNTS.map((count) => ({ id: String(count), name: String(count) }))} onPick={(count) => setPick({ ...pick, count: Number(count) })} />
        </div>}
        <button type="button" data-drill-next disabled={!chosen || !drillPool(pick, level, weights).length} onClick={() => (one ? onOne(one) : onNext(pick))} className={`gap-2 ${ACT_BUTTON}`}>
          {ui.fcStart}
          {locked && chosen && !one ? <LineIcon name="lock" className="size-5" /> : null}
        </button>
      </BottomBar>
    </>
  );
}
