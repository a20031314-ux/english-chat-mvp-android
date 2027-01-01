"use client";

import { useId } from "react";
import { BodyLayer } from "@/components/FullScreenLayer";
import type { UICopy } from "@/lib/copy";

/**
 * 결제가 필요한 순간에 뜨는 창 하나 — 유료 기능을 눌렀거나 몫을 다 썼을 때만(사용자 2026-12-31). 저절로 띄우지 않는다.
 * 한 줄(line)과 요금제로 가는 버튼. 여는 곳은 useBillingUi().askPlan(line), 통화·시험 전체 화면 위에도 뜬다.
 */
export function PlanSheet({ ui, line, onPlans, onClose }: { ui: UICopy; line: string; onPlans: () => void; onClose: () => void }) {
  const id = useId();
  return (
    <BodyLayer>
      <div className="fixed inset-0 z-[140] flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={id}
          data-plan-sheet
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => (event.key === "Escape" ? onClose() : undefined)}
          className="w-full max-w-lg rounded-t-2xl border border-line bg-surface p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:rounded-2xl"
        >
          <div className="flex items-start gap-2 pb-4">
            <p id={id} className="min-w-0 flex-1 py-2 text-title font-semibold leading-relaxed text-ink">{line}</p>
            <button type="button" onClick={onClose} aria-label={ui.billingClose} className="flex size-11 shrink-0 items-center justify-center text-title text-slate-400">✕</button>
          </div>
          <button type="button" autoFocus data-plan-open onClick={onPlans} className="min-h-12 w-full rounded-xl bg-platinum px-5 text-chat font-semibold text-canvas hover:bg-platinum-hover">
            {ui.billingOpen}
          </button>
        </div>
      </div>
    </BodyLayer>
  );
}
