"use client";

import { useState, type ReactNode } from "react";
import { baseKindName } from "@/components/exam/opic/Result";
import type { UICopy } from "@/lib/copy";
import { TOPICS } from "@/lib/exam/opic/bank";
import { DRILL_COUNTS, DRILL_KINDS, drillPool, type DrillPick } from "@/lib/exam/opic/drill";
import type { Level } from "@/lib/exam/opic/diagnosis";
import { TOPIC_NAME } from "@/lib/exam/opic/survey";
import type { Weights } from "@/lib/exam/opic/mock";

/** 골라 연습의 고르는 화면 — [고른 것만 | 고른 것 빼고] · 유형 · 설문 주제 · 돌발 주제 · 문항 수. */

function Chip({ on, mark, role = "checkbox", onClick, children }: { on: boolean; mark: string; role?: "checkbox" | "radio"; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role={role} aria-checked={on} data-drill={mark} onClick={onClick} className={`min-h-11 rounded-full border px-4 text-note ${on ? "border-platinum bg-platinum text-canvas" : "border-line text-ink hover:bg-white/5"}`}>
      {children}
    </button>
  );
}

function Group({ title, role = "group", children }: { title: string; role?: "group" | "radiogroup"; children: ReactNode }) {
  return (
    <section role={role} aria-label={title} className="flex flex-col gap-2.5">
      <h2 className="text-chat font-semibold text-ink">{title}</h2>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

const flipped = <T,>(list: readonly T[], one: T): T[] => (list.includes(one) ? list.filter((item) => item !== one) : [...list, one]);

export function DrillSetup({ ui, start, level, weights, onNext }: { ui: UICopy; start: DrillPick; level: Level; weights: Weights; onNext: (pick: DrillPick) => void }) {
  const [pick, setPick] = useState(start);
  const topics = (kind: "survey" | "surprise") =>
    TOPICS.filter((topic) => topic.kind === kind).map((topic) => (
      <Chip key={topic.id} mark={topic.id} on={pick.topics.includes(topic.id)} onClick={() => setPick({ ...pick, topics: flipped(pick.topics, topic.id) })}>
        {ui[TOPIC_NAME[topic.id]!] as string}
      </Chip>
    ));
  const chosen = pick.kinds.length + pick.topics.length > 0;
  return (
    <div className="flex flex-col gap-6">
      <div role="radiogroup" aria-label={ui.opicDrill} className="flex gap-2">
        {(["only", "except"] as const).map((mode) => (
          <Chip key={mode} role="radio" mark={mode} on={pick.mode === mode} onClick={() => setPick({ ...pick, mode })}>
            {mode === "only" ? ui.opicDrillOnly : ui.opicDrillExcept}
          </Chip>
        ))}
      </div>
      <Group title={ui.opicDrillTypes}>
        {DRILL_KINDS.map((kind) => (
          <Chip key={kind} mark={kind} on={pick.kinds.includes(kind)} onClick={() => setPick({ ...pick, kinds: flipped(pick.kinds, kind) })}>
            {baseKindName(ui, kind)}
          </Chip>
        ))}
      </Group>
      <Group title={ui.opicDrillSurvey}>{topics("survey")}</Group>
      <Group title={ui.opicSurprise}>{topics("surprise")}</Group>
      <div className="sticky bottom-0 -mx-4 flex flex-col gap-3 border-t border-line bg-canvas px-4 py-3">
        <div role="radiogroup" aria-label={ui.opicDrillCount.replace("{n}", String(pick.count))} className="flex flex-wrap gap-2">
          {DRILL_COUNTS.map((count) => (
            <Chip key={count} role="radio" mark={`count${count}`} on={pick.count === count} onClick={() => setPick({ ...pick, count })}>
              {ui.opicDrillCount.replace("{n}", String(count))}
            </Chip>
          ))}
        </div>
        <button type="button" data-drill-next disabled={!chosen || !drillPool(pick, level, weights).length} onClick={() => onNext(pick)} className="min-h-12 rounded-full bg-platinum px-5 text-chat font-semibold text-canvas hover:bg-platinum-hover disabled:opacity-60">
          {ui.fcStart}
        </button>
      </div>
    </div>
  );
}
