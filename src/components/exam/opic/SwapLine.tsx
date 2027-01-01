"use client";

import { useState } from "react";
import type { UICopy } from "@/lib/copy";
import { filled, pieces, type Swap } from "@/lib/exam/opic/study";

/** 바꿀 수 있는 자리가 든 문장 — 라임 점선을 누르면 다른 말이나 내 말로(스크립트·추천 스크립트가 같이 씀). */
type Swaps = readonly (Swap | undefined)[];

/** 자리를 누르면 후보와 내 말 칸이 문장 아래에 열린다. */
export function Line({ en, swaps, open, onOpen }: { en: string; swaps: readonly (Swap | undefined)[]; open: number | null; onOpen: (slot: number) => void }) {
  return (
    <>
      {pieces(en).map((piece, index) =>
        "text" in piece ? (
          <span key={index}>{piece.text}</span>
        ) : (
          <button key={index} type="button" data-study-slot={piece.slot} aria-expanded={open === piece.slot} onClick={() => onOpen(piece.slot)} className={`border-b-2 border-dashed border-pick px-0.5 py-1 text-ink ${open === piece.slot ? "bg-white/10" : "hover:bg-white/5"}`}>
            {filled(piece.options, swaps[piece.slot])}
          </button>
        ),
      )}
    </>
  );
}

export function SwapPanel({ ui, options, value, onChange }: { ui: UICopy; options: readonly string[]; value: Swap | undefined; onChange: (swap: Swap) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label={ui.opicMyWords} className="flex flex-col">
        {options.length > 1 ? options.map((option, index) => {
          const on = typeof value !== "string" && (value ?? 0) === index;
          return (
            <button key={option} type="button" role="radio" aria-checked={on} lang="en" dir="ltr" data-study-option={index} onClick={() => onChange(index)} className={`flex min-h-11 items-center gap-3 px-1 text-start text-body hover:bg-white/5 ${on ? "font-semibold text-ink" : "text-slate-300"}`}>
              <span className="min-w-0 flex-1">{option}</span>
              {on ? <span aria-hidden>✓</span> : null}
            </button>
          );
        }) : null}
      </div>
      <label className="flex flex-col gap-1 text-note text-slate-400">
        {ui.opicMyWords}
        <input lang="en" dir="ltr" data-study-own value={typeof value === "string" ? value : ""} maxLength={120} onChange={(event) => onChange(event.target.value)} className="min-h-11 w-full rounded-xl bg-white/10 px-3 text-chat text-ink" />
      </label>
    </div>
  );
}

export const optionsOf = (en: string, slot: number): string[] => pieces(en).flatMap((piece) => ("slot" in piece && piece.slot === slot ? piece.options : []));

/** 모범답안의 한 문장 — 자리를 바꿔 볼 수 있고, 바꾼 것은 스크립트 전체에도 남는다. */
export function SwapLine({ ui, en, swaps, onSwap }: { ui: UICopy; en: string; swaps: Swaps; onSwap: (slot: number, swap: Swap) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <p lang="en" dir="ltr" className="text-focus font-bold leading-relaxed text-ink">
        <Line en={en} swaps={swaps} open={open} onOpen={(slot) => setOpen((now) => (now === slot ? null : slot))} />
      </p>
      {open === null ? null : <SwapPanel ui={ui} options={optionsOf(en, open)} value={swaps[open]} onChange={(swap) => onSwap(open, swap)} />}
    </>
  );
}
