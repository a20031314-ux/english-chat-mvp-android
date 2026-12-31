"use client";

import type { ReactNode } from "react";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { examText, type ExamGroup, type ExamScreen } from "@/lib/exam/kit";

/** 유형 구조도 — 시험의 묶음 순서대로 유형 칸, 누르면 그 유형만 푼다. 실력 표시는 두지 않는다. */
export function TypeMap({ ui, locale, groups, onPick, onMany, locked = false, onClose }: ExamScreen & { groups: readonly ExamGroup[]; onPick: (typeId: string) => void; /** 여럿 고르기(kit.Pick)가 있는 시험만. */ onMany?: () => void; /** 여럿 고르기가 유료. */ locked?: boolean }) {
  return (
    <ExamLayer title={ui.examTypes} close={ui.billingClose} onClose={onClose}>
      <ol className="flex flex-col">
        {groups.map((group, at) => (
          <li key={group.id} className="relative flex flex-col gap-2.5 pb-6 ps-6">
            <span aria-hidden className="absolute start-0 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-slate-400" />
            {at < groups.length - 1 ? <span aria-hidden className="absolute bottom-0 start-1 top-5 w-px bg-line" /> : null}
            <h3 className="flex flex-wrap items-baseline gap-x-2 text-chat font-semibold text-ink">
              {examText(group.name, locale)}
              {group.where ? <span className="text-caption font-normal text-slate-400">{examText(group.where, locale)}</span> : null}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {group.types.map((type) => (
                <button
                  key={type.id}
                  type="button"
                  data-exam-type={type.id}
                  disabled={!type.ready}
                  onClick={() => onPick(type.id)}
                  className={`flex min-h-14 min-w-0 flex-col items-start justify-center rounded-xl border px-3 py-2 text-start ${type.ready ? "border-line bg-surface text-ink hover:bg-white/5" : "border-dashed border-line text-slate-400"}`}
                >
                  <span className={`text-note ${type.ready ? "font-semibold" : ""}`}>{examText(type.name, locale)}</span>
                  {type.ready ? null : <span className="text-meta">{ui.examSoon}</span>}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
      {onMany ? (
        <button type="button" data-exam-many onClick={onMany} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-5 text-start text-ink hover:bg-white/5">
          <span className="min-w-0 flex-1 text-chat font-semibold">{ui.examPickMany}</span>
          {locked ? <span aria-hidden className="shrink-0 text-body">🔒</span> : <span aria-hidden className="shrink-0 text-title text-slate-400 rtl:rotate-180">›</span>}
        </button>
      ) : null}
      {/* 유형 구조도 맨 아래 네이티브 하나. */}
      <NativeAdSlot feedId="exam-types" slotKey="exam-types-end" spaced />
    </ExamLayer>
  );
}

/** 시험 탭에서 여는 전체 화면의 틀 — 제목과 닫기. */
export function ExamLayer({ title, close, onClose, children }: { title: string; close: string; onClose: () => void; children: ReactNode }) {
  return (
    <FullScreenLayer>
      <header className="flex shrink-0 items-center gap-1 border-b border-line px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <h2 className="min-w-0 flex-1 truncate text-title font-semibold text-ink">{title}</h2>
        <button type="button" data-exam-close aria-label={close} title={close} onClick={onClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-note text-slate-400 hover:bg-white/10 hover:text-ink">
          ✕
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">{children}</div>
      </div>
    </FullScreenLayer>
  );
}
