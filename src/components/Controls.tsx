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

/** 그림 하나는 기능 하나에만(사용자 2027-01-01 "다른기능인데 아이콘이 똑같아") — 새 기능은 여기 새 그림을 더한다. 뜻은 hub/app/DESIGN.md "아이콘". */
const PATHS = {
  sound: "M4 9.500v5h3.500l4.500 4v-13l-4.500 4H4ZM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11",
  go: "m9.500 6 6 6-6 6",
  down: "m6 9.500 6 6 6-6",
  back: "m14.500 6-6 6 6 6",
  close: "m6.500 6.500 11 11M17.500 6.500l-11 11",
  bookmark: "M7.500 3.500h9A1.500 1.500 0 0 1 18 5v15.500l-6-4.300-6 4.300V5a1.500 1.500 0 0 1 1.500-1.500Z",
  plus: "M12 5v14M5 12h14",
  trash: "M5 7h14M9.500 7V4.500h5V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500",
  edit: "m14.500 5.500 4 4L8.500 19.500l-4.500.5.5-4.500ZM12.500 7.500l4 4",
  send: "M12 19.500v-15M5.500 11 12 4.500 18.500 11",
  check: "m5.500 12.500 4.200 4.200L18.500 7.500",
  lock: "M7.500 10.500h9a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-5.500a2 2 0 0 1 2-2ZM8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500",
  phone: "M6.500 4h3l1.500 4-2 1.500a11 11 0 0 0 5.500 5.500l1.500-2 4 1.500v3a2 2 0 0 1-2.200 2A16.500 16.500 0 0 1 4.500 6.200 2 2 0 0 1 6.500 4Z",
  types: "M5 5h5.500v5.500H5ZM13.500 5H19v5.500h-5.500ZM5 13.500h5.500V19H5ZM13.500 13.500H19V19h-5.500Z",
  script: "M7 3.500h7l4 4V20.500H7a1.500 1.500 0 0 1-1.500-1.500V5A1.500 1.500 0 0 1 7 3.500ZM14 3.500v4h4M9 12h6M9 15.500h4",
  mock: "M12 6.500a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM12 10v3.500l2.300 1.500M9.500 3.500h5M12 3.500v3",
  again: "M17.500 3.500 20.500 6.500l-3 3M20.500 6.500H8a4.500 4.500 0 0 0-4.500 4.500v.5M6.500 20.500l-3-3 3-3M3.500 17.500H16a4.500 4.500 0 0 0 4.500-4.500v-.5",
  person: "M12 4a3.800 3.800 0 1 0 0 7.600A3.800 3.800 0 0 0 12 4ZM4.500 20c.6-3.700 3.600-5.700 7.500-5.700s6.900 2 7.500 5.700",
  record: "M4.500 12a7.500 7.500 0 1 0 2.300-5.400L4.500 9M4.500 4.500V9H9M12 8v4.300l2.800 1.700",
  mic: "M12 3.500a3 3 0 0 1 3 3V11a3 3 0 0 1-6 0V6.500a3 3 0 0 1 3-3ZM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3",
  crown: "M4.5 17.500 3.500 7.500l4.800 3.700L12 5l3.700 6.200 4.800-3.700-1 10ZM5 20.500h14",
  horn: "M4.500 10v4h3l8.500 4.500v-13L7.500 10ZM19 9.500a4 4 0 0 1 0 5M7.500 14l1 5h2.500l-1-4",
  home: "m3.500 11.500 8.500-7.500 8.500 7.500M5.500 10v9.500h13V10M10 19.500v-5.500h4v5.500",
  cap: "M12 5 2.500 9.500 12 14l9.500-4.500ZM6.500 11.500v4.500c3 2.500 8 2.500 11 0v-4.500M21.500 9.500v5.500",
  film: "M4.500 5.500h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1ZM10 9v6l5-3Z",
  ear: "M4.500 14v-2a7.500 7.500 0 0 1 15 0v2M4.500 14h3v5.500h-1.500A1.500 1.500 0 0 1 4.500 18ZM19.500 14h-3v5.500H18a1.500 1.500 0 0 0 1.500-1.500Z",
  note: "M5.500 5h13a1.500 1.500 0 0 1 1.500 1.500v8a1.500 1.500 0 0 1-1.500 1.500H12l-4.500 4v-4h-2A1.500 1.500 0 0 1 4 14.500v-8A1.500 1.500 0 0 1 5.500 5ZM8 9h8M8 12h5",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM10.500 3.500h3l.5 2.500 1.700 1 2.400-.9 1.500 2.600-1.900 1.700v2l1.900 1.700-1.500 2.600-2.400-.9-1.700 1-.5 2.500h-3l-.5-2.500-1.700-1-2.400.9-1.500-2.600 1.900-1.700v-2L4.400 8.700l1.500-2.600 2.400.9 1.700-1Z",
  flag: "M6 20.500V4.500M6 5h11.500l-2.500 4 2.500 4H6",
  dictionary: "M7.500 3.500H18.500V16.500H7.500A2 2 0 0 0 5.500 18.500V5.500A2 2 0 0 1 7.500 3.500ZM5.500 18.500A2 2 0 0 0 7.500 20.500H18.500V16.500M9.500 13 12 6.500 14.500 13M10.400 11h3.200",
  passage: "M4.500 6h15M4.500 10h15M4.500 14h15M4.500 18h8.500",
  blank: "M4.500 6.500h15M4 15.500h2.500M17.500 15.500H20M9 12h6v7H9Z",
  target: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 12h.010",
  place: "M12 20.500c-4-4.300-6.500-7.300-6.500-10.500a6.500 6.500 0 0 1 13 0c0 3.200-2.500 6.200-6.500 10.500ZM12 7.700a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600Z",
  tutor: "M8.500 8.500a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400ZM2.500 20.500c.5-2.600 2.800-3.800 6-3.800s5.500 1.200 6 3.800M14 3.500h5.500A1.500 1.500 0 0 1 21 5v3.500a1.500 1.500 0 0 1-1.500 1.500H17.500l-2.500 2v-2H14A1.500 1.500 0 0 1 12.500 8.500V5A1.500 1.500 0 0 1 14 3.500Z",
  keyboard: "M4.500 6.500h15A1.500 1.500 0 0 1 21 8v8a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 16V8a1.500 1.500 0 0 1 1.500-1.500ZM7 10h.010M10.300 10h.010M13.700 10h.010M17 10h.010M8 14h8",
  refresh: "M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15",
  search: "M10.500 4.500a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM15 15l5 5",
  book: "M12 6.500c-2-1.500-4.500-2-8-2V18c3.500 0 6 .5 8 2 2-1.500 4.500-2 8-2V4.500c-3.500 0-6 .5-8 2ZM12 6.500V20",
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

/**
 * 아이콘만으로 뜻이 통하는 동작 — 닫기 ✕ · 추가 + · 수정 연필 · 삭제 휴지통. 이름은 `aria-label`로만.
 * 닫기는 회색, 삭제는 빨강, 나머지는 하늘색.
 */
export function IconButton({ name, label, filled = false, disabled, onClick, className = "", ...data }: { name: LineIconName; label: string; /** 이미 한 것(저장한 책갈피). */ filled?: boolean; disabled?: boolean; onClick: () => void; className?: string; [key: `data-${string}`]: string | number | boolean | undefined }) {
  const tone = name === "close" ? "text-slate-300 hover:text-white" : name === "trash" ? "text-bad hover:text-white" : "text-info hover:text-white";
  return (
    <button type="button" {...data} aria-label={label} title={label} disabled={disabled} onClick={onClick} className={`inline-grid size-11 shrink-0 place-items-center disabled:opacity-50 ${tone} ${className}`}>
      <LineIcon name={name} className={filled ? "size-6 fill-current" : undefined} />
    </button>
  );
}

export type Mark = "full" | "half" | "empty" | "off";
const MARK_TONE: Record<Mark, string> = { full: "text-good", half: "text-warn", empty: "text-slate-400", off: "text-bad" };

/** 줄마다 되풀이되는 상태 — 글자 대신 채워진 원 · 반만 찬 원 · 빈 원 · 줄 그은 원. 색이 아니라 모양으로 갈린다. */
export function StateMark({ mark, name }: { mark: Mark; /** 화면 읽기 기능이 읽을 이름. 옆에 글이 있으면 뺀다. */ name?: string }) {
  return (
    <svg role={name ? "img" : undefined} aria-label={name} aria-hidden={name ? undefined : true} data-mark={mark} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={`size-4 shrink-0 ${MARK_TONE[mark]}`}>
      <circle cx="8" cy="8" r="6" fill={mark === "full" ? "currentColor" : "none"} />
      {mark === "half" ? <path d="M8 2a6 6 0 0 0 0 12Z" fill="currentColor" stroke="none" /> : null}
      {mark === "off" ? <path d="m4 12 8-8" /> : null}
    </svg>
  );
}

/** 표시의 뜻 — 목록 위에 한 번만, 그 목록에 나온 것만. */
export function MarkKey({ marks }: { marks: readonly { mark: Mark; name: string }[] }) {
  return (
    <p aria-hidden data-mark-key className="flex flex-wrap gap-x-4 gap-y-1 text-note text-slate-400">
      {marks.map((one) => <span key={one.mark} className="inline-flex items-center gap-1.5"><StateMark mark={one.mark} />{one.name}</span>)}
    </p>
  );
}

/** 문장 속의 표현 — 글자 뒤의 옅은 강조. 밑줄을 쓰지 않는다(사용자 2027-01-01). */
export const EXPRESSION_MARK = "rounded-lg box-decoration-clone bg-warn/20 px-0.5";

/** 한 번 학습한 것의 이름·제목 글자 — 흐리게. 늘 LearnedMark와 같이 쓴다. */
export const LEARNED_TEXT = "text-slate-400";

/**
 * 한 번 학습한 것 — 단어·문제·영상·글 어디서나 이 초록 체크 하나(사용자 2027-01-01 "한번 학습한것들은 다 표시해줘").
 * 뜻은 "한 번 학습했다"뿐이다. 맞았는지, 몇 번 했는지, 얼마나 아는지는 담지 않는다. label은 늘 `ui.learnedMark`.
 * small은 낱말처럼 촘촘한 목록에, 그림 위에는 className으로 자리만 준다.
 */
export function LearnedMark({ label, small = false, className = "" }: { label: string; small?: boolean; className?: string }) {
  return (
    <span role="img" aria-label={label} data-learned className={`grid shrink-0 place-items-center rounded-full bg-good text-canvas ${small ? "size-5" : "size-7"} ${className}`}>
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className={small ? "size-3.5" : "size-5"}>
        <path d="m6 12.5 4 4 8-9" />
      </svg>
    </span>
  );
}

/** 다른 화면으로 들어가는 줄 — 이름 하나, 끝에 › 하나. 유료면 › 자리에 자물쇠. 상태가 있으면 이름 앞에 표시(StateMark). */
export function GoRow({ label, mark, learned, day, locked = false, lang, onClick, ...data }: { label: ReactNode; mark?: ReactNode; /** 한 번 학습한 줄이면 `ui.learnedMark` — 앞에 초록 체크, 글자는 흐리게. */ learned?: string; /** 마지막으로 학습한 날(studiedDay) — 줄 끝에. */ day?: string; locked?: boolean; lang?: string; onClick: () => void; [key: `data-${string}`]: string | number | boolean | undefined }) {
  return (
    <button type="button" {...data} onClick={onClick} className={`flex min-h-14 w-full items-center gap-3 border-b border-line py-2.5 text-start text-chat font-semibold last:border-b-0 hover:text-white ${learned ? LEARNED_TEXT : "text-ink"}`}>
      {learned ? <LearnedMark label={learned} /> : mark}
      <span lang={lang} dir={lang ? "ltr" : "auto"} className="min-w-0 flex-1">{label}</span>
      {day ? <span className="shrink-0 text-note font-normal text-slate-400">{day}</span> : null}
      <LineIcon name={locked ? "lock" : "go"} className={`size-5 ${locked ? "text-warn" : "text-slate-400"}`} />
    </button>
  );
}

/** 들어가는 카드 — 안의 내용 첫머리가 보이고 끝에 ›. 화면에 하나. */
export function EnterCard({ title, line, onClick, ...data }: { title: string; line: string; onClick: () => void; [key: `data-${string}`]: string | number | boolean | undefined }) {
  return (
    <button type="button" {...data} onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl bg-surface-raised p-4 text-start hover:bg-white/10">
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-title font-bold text-ink">{title}</span>
        <span lang="en" dir="ltr" className="line-clamp-2 text-chat leading-relaxed text-slate-300">{line}</span>
      </span>
      <LineIcon name="go" className="size-6 text-slate-400" />
    </button>
  );
}

const CARD_TONE = {
  sky: "bg-menu-sky/15 text-menu-sky",
  violet: "bg-menu-violet/15 text-menu-violet",
  orange: "bg-menu-orange/15 text-menu-orange",
  gray: "bg-white/10 text-slate-300",
} as const;

/**
 * 탭 첫 화면의 메뉴 — 가로로 긴 카드에 아이콘과 이름만(사용자 2026-12-31).
 * 자주 쓰는 것은 big(MenuCards 안에서 남는 높이를 나눠 채움), 덜 쓰는 것은 small. 첫 화면이 아닌 곳의 목록은 GoRow.
 */
export function MenuCard({ icon, tone, label, size = "big", onClick, ...data }: { icon: LineIconName; tone: keyof typeof CARD_TONE; label: string; size?: "big" | "small"; onClick: () => void; [key: `data-${string}`]: string | number | boolean | undefined }) {
  const [box, tile, mark, name] = {
    big: ["min-h-18 max-h-36 flex-1 gap-4 px-4 py-2", "size-14", "size-8", "text-heading font-bold"],
    small: ["min-h-16 gap-4 px-4 py-2.5", "size-11", "size-6", "text-chat font-semibold"],
  }[size];
  return (
    <button type="button" {...data} onClick={onClick} className={`flex w-full items-center rounded-2xl bg-surface-raised text-ink hover:bg-white/10 text-start ${box}`}>
      <span className={`grid shrink-0 place-items-center rounded-xl ${CARD_TONE[tone]} ${tile}`}>
        <LineIcon name={icon} className={mark} />
      </span>
      <span dir="auto" className={`min-w-0 flex-1 ${name}`}>{label}</span>
    </button>
  );
}

/** 여러 개 고르는 줄 — 끝의 체크 칸만 라임으로 채운다. */
export function CheckRow({ label, on, onClick, ...data }: { label: ReactNode; on: boolean; onClick: () => void; [key: `data-${string}`]: string | number | boolean | undefined }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} {...data} onClick={onClick} className="flex min-h-13 w-full items-center gap-3 border-b border-line text-start text-chat font-semibold text-ink last:border-b-0">
      <span dir="auto" className="min-w-0 flex-1">{label}</span>
      <span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-lg ${on ? "bg-pick text-canvas" : "bg-white/15"}`}>{on ? <LineIcon name="check" className="size-5" /> : null}</span>
    </button>
  );
}

/** 하나 고르는 줄 — 고른 줄 끝에만 라임 ✓. extra는 그 줄의 다른 동작(목소리 미리 듣기). */
export function ChoiceRow({ label, on, onClick, extra, ...data }: { label: ReactNode; on: boolean; onClick: () => void; extra?: ReactNode; [key: `data-${string}`]: string | number | boolean | undefined }) {
  return (
    <div className="flex items-center border-b border-line last:border-b-0">
      <button type="button" role="radio" aria-checked={on} {...data} onClick={onClick} className="flex min-h-13 min-w-0 flex-1 items-center gap-3 text-start text-chat font-semibold text-ink">
        <span dir="auto" className="min-w-0 flex-1">{label}</span>
        {on ? <LineIcon name="check" className="size-5 text-pick" /> : null}
      </button>
      {extra}
    </div>
  );
}

/** 메뉴 카드 묶음 — 부모(세로 flex)의 남는 높이를 채운다. 맨 위의 내용 카드(지금 풀 문제)도 같이 넣으면 함께 늘어난다. */
export function MenuCards({ children }: { children: ReactNode }) {
  return <div className="flex flex-1 flex-col gap-3">{children}</div>;
}

/** 보기 전환 — 한 화면에 한 줄. 고른 쪽만 라임 밑줄. 아이콘을 주면 글 대신 아이콘만, 한 줄을 고르게 나눈다(이름은 aria-label). */
export function ViewTabs<T extends string>({ label, value, tabs, onPick, big = false, wide = false, mark }: { label: string; value: T; tabs: readonly { id: T; name: string; icon?: LineIconName }[]; onPick: (id: T) => void; big?: boolean; /** 탭 첫 화면의 두 갈래 — 너비를 똑같이 나눈다. */ wide?: boolean; /** data-<mark>={id} — 점검 스크립트가 찾는 이름. */ mark?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={`flex border-b border-line ${tabs[0]?.icon ? "" : wide ? "overflow-x-auto" : "gap-6 overflow-x-auto"}`}>
      {tabs.map((tab) => {
        const on = tab.id === value;
        return (
          <button key={tab.id} type="button" role="radio" aria-checked={on} aria-label={tab.icon ? tab.name : undefined} title={tab.icon ? tab.name : undefined} {...(mark ? { [`data-${mark}`]: tab.id } : {})} onClick={() => onPick(tab.id)} className={`${wide ? "min-h-13 flex-1" : `min-h-11 min-w-8 ${tab.icon ? "grid flex-1 place-items-center" : "shrink-0"}`} whitespace-nowrap border-b-3 ${big ? "text-title" : "text-chat"} ${on ? "border-pick font-bold text-ink" : "border-transparent text-slate-400 hover:text-ink"}`}>
            {tab.icon ? <LineIcon name={tab.icon} /> : tab.name}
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
