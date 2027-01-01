"use client";

import type { ReactNode } from "react";
import type { UICopy } from "@/lib/copy";
import { isSituation } from "@/lib/exam/opic/question";

/** 시험 화면 공용 틀 — 밝은 바탕의 머리·몸·바닥(점검·난이도·문항·끝). 색은 globals.css의 exam 토큰만. */

export function ExamFrame({ title, right, progress, footer, children }: { title: string; right?: ReactNode; /** 0~1 — 문항 화면만. */ progress?: number; footer: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-exam text-exam-ink">
      <header className="flex min-h-13 shrink-0 items-center justify-between gap-3 border-b border-exam-line bg-exam-paper px-4 pt-[env(safe-area-inset-top)]">
        <h1 className="text-chat font-bold">{title}</h1>
        {right}
      </header>
      {progress === undefined ? null : (
        <div aria-hidden className="h-1 shrink-0 bg-exam-line">
          <div className="h-1 bg-exam-navy" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-5">{children}</div>
      </div>
      <footer className="shrink-0 border-t border-exam-line bg-exam-paper px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto flex w-full max-w-xl items-center justify-end gap-3">{footer}</div>
      </footer>
    </div>
  );
}

/** 시험이 읽어 주는 말 — 내가 할 답과 섞이지 않게 어디서나 이름을 붙이고 왼쪽에 선을 긋는다. */
export function Asked({ ui, text, listen }: { ui: UICopy; text: string; /** 🔊 — 이름 옆. */ listen?: ReactNode }) {
  return (
    <div data-opic-asked className="flex flex-col gap-2 border-s-2 border-slate-400 ps-4">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <span className="text-note font-semibold text-slate-300">{askedName(ui, text)}</span>
        {listen}
      </div>
      <p lang="en" dir="ltr" className="text-body leading-relaxed text-slate-200">{text}</p>
    </div>
  );
}

export const askedName = (ui: UICopy, text: string): string => (isSituation(text) ? ui.opicSituation : ui.opicAsked);

export function NextButton({ label = "Next", disabled = false, onClick }: { label?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" data-exam-next disabled={disabled} onClick={onClick} className="min-h-12 min-w-28 rounded-lg bg-exam-next px-5 text-chat font-semibold text-exam-paper disabled:opacity-45">
      {label}
    </button>
  );
}

export function PlainButton({ children, disabled = false, onClick, className = "" }: { children: ReactNode; disabled?: boolean; onClick: () => void; className?: string }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={`flex min-h-12 items-center justify-center gap-2 rounded-lg border border-exam-edge bg-exam-paper px-4 text-body font-semibold text-exam-ink disabled:opacity-45 ${className}`}>
      {children}
    </button>
  );
}

export function CloseButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="-me-2 flex size-11 items-center justify-center text-title">
      <span aria-hidden>✕</span>
    </button>
  );
}

/** 고르는 한 줄 — 하나만(동그라미) 또는 여럿(네모). */
export function Choice({ id, on, many = false, onPick, children }: { id: string | number; on: boolean; many?: boolean; onPick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role={many ? "checkbox" : "radio"}
      data-exam-pick={id}
      aria-checked={on}
      onClick={onPick}
      className={`flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg border px-3.5 py-2.5 text-start text-body ${on ? "border-exam-navy bg-exam-pick" : "border-exam-edge bg-exam-paper"}`}
    >
      <span aria-hidden className={`flex size-5 shrink-0 items-center justify-center border-2 ${many ? "rounded-lg" : "rounded-full"} ${on ? "border-exam-navy" : "border-exam-edge"}`}>
        {on ? <span className={`size-2.5 bg-exam-navy ${many ? "" : "rounded-full"}`} /> : null}
      </span>
      <span className="min-w-0">{children}</span>
    </button>
  );
}

/** 시험 밖 화면(시작·결과) — 앱의 어두운 바탕. */
export function Plain({ title, back, onBack, inner = false, actions, children }: { title: string; back: string; onBack: () => void; /** 한 겹 안 — ✕ 대신 ‹. */ inner?: boolean; /** 제목 옆의 아이콘(듣기·저장). */ actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-canvas">
      <header className="flex min-h-13 shrink-0 items-center gap-2 border-b border-line px-2 pt-[env(safe-area-inset-top)]">
        <button type="button" aria-label={back} title={back} onClick={onBack} className="flex size-11 items-center justify-center text-title text-ink">
          <span aria-hidden className={inner ? "rtl:rotate-180" : ""}>{inner ? "‹" : "✕"}</span>
        </button>
        <h1 className="min-w-0 flex-1 truncate text-title font-semibold text-ink">{title}</h1>
        {actions ? <div className="flex shrink-0 items-center">{actions}</div> : null}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col gap-4 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">{children}</div>
      </div>
    </div>
  );
}
