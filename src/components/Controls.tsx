"use client";

import type { ReactNode } from "react";

/**
 * 버튼 부품 — 하는 일마다 모양과 색이 하나(hub/app/DESIGN.md "버튼").
 * 버튼 하나에는 글 하나 또는 아이콘 하나. 설명·상태·배지를 같이 넣지 않는다.
 */

/** 화면의 할 일 — 한 화면에 하나, 맨 아래. */
export const ACT_BUTTON = "flex min-h-13 w-full items-center justify-center rounded-xl bg-act px-5 text-center text-chat font-bold text-white hover:bg-act-hover disabled:opacity-50";
/** 마이크·전화가 켜지는 일에만. */
export const CALL_BUTTON = "flex min-h-13 w-full items-center justify-center rounded-full bg-call px-5 text-center text-chat font-bold text-white hover:bg-call-hover disabled:opacity-50";
/** 그 자리의 동작 — 듣기·보기·저장. 테두리도 바탕도 없다. */
export const INLINE_BUTTON = "inline-flex min-h-11 items-center text-start text-chat font-semibold text-info hover:text-white disabled:opacity-50";
/** 아이콘만 있는 동작 — 이름은 aria-label. */
export const ICON_BUTTON = "inline-grid size-11 shrink-0 place-items-center text-info hover:text-white disabled:opacity-50";
/** 지우기·그만두기 — 다른 버튼과 32 이상 떨어뜨린다. */
export const DELETE_BUTTON = "mt-8 inline-flex min-h-11 items-center self-start text-chat font-semibold text-bad";

const PATHS = {
  sound: "M4 9.500v5h3.500l4.500 4v-13l-4.500 4H4ZM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11",
  stop: "M7.500 7.500h9v9h-9z",
  go: "m9.500 6 6 6-6 6",
  back: "m14.500 6-6 6 6 6",
  close: "m6.500 6.500 11 11M17.500 6.500l-11 11",
  check: "m5.500 12.500 4.200 4.200L18.500 7.500",
  lock: "M7.500 10.500h9a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-5.500a2 2 0 0 1 2-2ZM8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500",
  phone: "M6.500 4h3l1.500 4-2 1.500a11 11 0 0 0 5.500 5.500l1.500-2 4 1.500v3a2 2 0 0 1-2.200 2A16.500 16.500 0 0 1 4.500 6.200 2 2 0 0 1 6.500 4Z",
} as const;
export type LineIconName = keyof typeof PATHS;

/** 선 아이콘 한 벌(굵기 1.8). 방향이 있는 것은 오른쪽에서 왼쪽으로 쓰는 앱 언어에서 뒤집힌다. */
export function LineIcon({ name, className = "size-6" }: { name: LineIconName; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${name === "go" || name === "back" ? "rtl:rotate-180 " : ""}${className}`}>
      <path d={PATHS[name]} />
    </svg>
  );
}

/** 다른 화면으로 들어가는 줄 — 이름 하나, 끝에 › 하나. 유료면 › 자리에 자물쇠. */
export function GoRow({ label, locked = false, lang, onClick, ...data }: { label: ReactNode; locked?: boolean; lang?: string; onClick: () => void; [key: `data-${string}`]: string | number | boolean | undefined }) {
  return (
    <button type="button" {...data} onClick={onClick} className="flex min-h-14 w-full items-center gap-3 border-b border-line py-2.5 text-start text-chat font-semibold text-ink last:border-b-0 hover:text-white">
      <span lang={lang} dir={lang ? "ltr" : "auto"} className="min-w-0 flex-1">{label}</span>
      <LineIcon name={locked ? "lock" : "go"} className={`size-5 ${locked ? "text-warn" : "text-slate-400"}`} />
    </button>
  );
}

/** 보기 전환 — 한 화면에 한 줄. 고른 쪽만 라임 밑줄. */
export function ViewTabs<T extends string>({ label, value, tabs, onPick, big = false, mark }: { label: string; value: T; tabs: readonly { id: T; name: string }[]; onPick: (id: T) => void; big?: boolean; /** data-<mark>={id} — 점검 스크립트가 찾는 이름. */ mark?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-6 overflow-x-auto border-b border-line">
      {tabs.map((tab) => {
        const on = tab.id === value;
        return (
          <button key={tab.id} type="button" role="radio" aria-checked={on} {...(mark ? { [`data-${mark}`]: tab.id } : {})} onClick={() => onPick(tab.id)} className={`min-h-11 shrink-0 whitespace-nowrap border-b-3 ${big ? "text-title" : "text-chat"} ${on ? "border-pick font-bold text-ink" : "border-transparent text-slate-400 hover:text-ink"}`}>
            {tab.name}
          </button>
        );
      })}
    </div>
  );
}

/** 화면 맨 아래에 붙는 할 일 자리. 글이 길어도 늘 보인다. 부모(ExamLayer·Plain)는 세로 flex이고, 그 아래 여백을 음수 여백으로 지운다. */
export function BottomBar({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-0 z-10 -mx-4 -mb-[max(1.5rem,env(safe-area-inset-bottom))] mt-auto border-t border-line bg-canvas px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">{children}</div>;
}
