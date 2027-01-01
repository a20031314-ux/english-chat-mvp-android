import type { ReactElement } from "react";

type TabIconProps = {
  active: boolean;
  className?: string;
};

type TabId = "map" | "chat" | "roleplay" | "video" | "vocab" | "rooms" | "people" | "messages" | "talk" | "random" | "exam" | "log" | "scenes" | "reading" | "my";

const iconBox = "h-6 w-6";

export function HomeTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${iconBox} ${className}`} aria-hidden>
      <path
        d="M4 10.8 12 4.2l8 6.6v7.4a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 18.2v-7.4Z"
        className={active ? "fill-platinum" : "fill-white/40"}
      />
      <path d="M9.8 20v-4.6a1 1 0 0 1 1-1h2.4a1 1 0 0 1 1 1V20" className="fill-canvas" />
    </svg>
  );
}

export function ExamTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${iconBox} ${className}`} aria-hidden>
      {/* A test paper with checked lines. */}
      <rect x="5" y="3.5" width="14" height="17" rx="2.2" className={active ? "fill-platinum" : "fill-white/40"} />
      <path d="m8 9 1.2 1.2L11.4 8M8 15l1.2 1.2 2.2-2.2M13.5 9.3H16M13.5 15.3H16" className="stroke-canvas" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ScenesTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${iconBox} ${className}`} aria-hidden>
      {/* A clapperboard: the open stick over the slate. */}
      <path d="m3.6 8.2 15.2-4.1a1 1 0 0 1 1.2.7l.4 1.5L4.3 10.6l-.7-2.4Z" className={active ? "fill-white/70" : "fill-white/30"} />
      <path d="M4 11.2h16.5v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7Z" className={active ? "fill-platinum" : "fill-white/40"} />
      <path d="M10.6 13.4v4.6l3.8-2.3-3.8-2.3Z" className="fill-canvas" />
    </svg>
  );
}

export function MyTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${iconBox} ${className}`} aria-hidden>
      {/* A folder with a sheet standing in it: what I kept. */}
      <rect x="7" y="3.5" width="10" height="9" rx="1.4" className={active ? "fill-white/55" : "fill-white/20"} />
      <path d="M3.5 9.8c0-1 .8-1.8 1.8-1.8h3.4l1.8 2h8.2c1 0 1.8.8 1.8 1.8v6.4c0 1-.8 1.8-1.8 1.8H5.3c-1 0-1.8-.8-1.8-1.8V9.8Z" className={active ? "fill-platinum" : "fill-white/40"} />
    </svg>
  );
}

export function LogTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${iconBox} ${className}`} aria-hidden>
      {/* Bars growing day by day. */}
      <rect x="4" y="13" width="4" height="7" rx="1.2" className={active ? "fill-white/55" : "fill-white/20"} />
      <rect x="10" y="9" width="4" height="11" rx="1.2" className={active ? "fill-white/75" : "fill-white/30"} />
      <rect x="16" y="4" width="4" height="16" rx="1.2" className={active ? "fill-platinum" : "fill-white/40"} />
    </svg>
  );
}

export function ChatTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${iconBox} ${className}`}
      aria-hidden
    >
      <path
        d="M4.5 6.75A2.25 2.25 0 0 1 6.75 4.5h10.5A2.25 2.25 0 0 1 19.5 6.75v7.5a2.25 2.25 0 0 1-2.25 2.25H9.3L5.4 19.8a.75.75 0 0 1-1.2-.6v-2.7A2.25 2.25 0 0 1 4.5 14.25v-7.5Z"
        className={active ? "fill-[#e8e8e4]" : "fill-white/40"}
      />
      <path
        d="M8 9.25h8M8 12.25h5"
        stroke="white"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function RoleplayTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${iconBox} ${className}`}
      aria-hidden
    >
      {/* Two bubbles rather than the chat tab's one: a roleplay is a scene with
          a second person already speaking in it. */}
      <path
        d="M3.2 6.4A1.9 1.9 0 0 1 5.1 4.5h8.2a1.9 1.9 0 0 1 1.9 1.9v4.4a1.9 1.9 0 0 1-1.9 1.9H7.6l-3 2.6a.6.6 0 0 1-1-.46V6.4Z"
        className={active ? "fill-[#e8e8e4]" : "fill-white/40"}
      />
      <path
        d="M20.8 12.2a1.7 1.7 0 0 0-1.7-1.7h-2.2v1.7a3.2 3.2 0 0 1-3.2 3.2h-4v.9c0 .94.76 1.7 1.7 1.7h5.3l2.7 2.3a.55.55 0 0 0 .9-.42V12.2Z"
        className={active ? "fill-white/55" : "fill-white/20"}
      />
    </svg>
  );
}

export function VideoTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${iconBox} ${className}`}
      aria-hidden
    >
      <rect
        x="3.5"
        y="6"
        width="17"
        height="12"
        rx="2.5"
        className={active ? "fill-[#e8e8e4]" : "fill-white/40"}
      />
      <path d="M10.2 9.2 15.3 12 10.2 14.8V9.2Z" fill="white" />
    </svg>
  );
}

export function VocabTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${iconBox} ${className}`}
      aria-hidden
    >
      <path
        d="M6.5 5.25h4.2c.7 0 1.3.3 1.8.8l.3.35.3-.35c.5-.5 1.1-.8 1.8-.8h4.2A1.75 1.75 0 0 1 20.85 7v10.1c0 .97-.78 1.75-1.75 1.75h-4.3c-.7 0-1.35.25-1.85.7l-.45.4-.45-.4a2.75 2.75 0 0 0-1.85-.7h-4.3A1.75 1.75 0 0 1 3.65 17.1V7c0-.97.78-1.75 1.75-1.75Z"
        className={active ? "fill-[#e8e8e4]" : "fill-white/40"}
      />
      <path
        d="M12.25 6.4v11.5"
        stroke="white"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ReadingTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${iconBox} ${className}`} aria-hidden>
      {/* 펼친 책. */}
      <path d="M12 6.300C10 4.800 7.300 4.300 3.500 4.300V17.700c3.800 0 6.500.5 8.500 2 2-1.500 4.700-2 8.500-2V4.300c-3.800 0-6.500.5-8.500 2Z" className={active ? "fill-white/25" : "fill-white/10"} stroke="white" strokeOpacity={active ? 0.9 : 0.5} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M12 6.300v13.400" stroke="white" strokeOpacity={active ? 0.9 : 0.5} strokeWidth="1.3" />
      <path d="M6 8.200c1.500.1 2.700.3 3.700.7M6 11.400c1.500.1 2.700.3 3.700.7M18 8.200c-1.500.1-2.700.3-3.700.7M18 11.400c-1.500.1-2.700.3-3.700.7" stroke="white" strokeOpacity={active ? 0.9 : 0.5} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function RoomsTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${iconBox} ${className}`} aria-hidden>
      {/* A microphone between two people: a room where people talk to each other. */}
      <circle cx="5.2" cy="9" r="2.1" className={active ? "fill-white/55" : "fill-white/20"} />
      <circle cx="18.8" cy="9" r="2.1" className={active ? "fill-white/55" : "fill-white/20"} />
      <path d="M2.4 16.6c.5-2 1.6-3.1 2.8-3.1s2.3 1.1 2.8 3.1" className={active ? "fill-white/55" : "fill-white/20"} />
      <path d="M16 16.6c.5-2 1.6-3.1 2.8-3.1s2.3 1.1 2.8 3.1" className={active ? "fill-white/55" : "fill-white/20"} />
      <rect x="9.6" y="4" width="4.8" height="9" rx="2.4" className={active ? "fill-[#e8e8e4]" : "fill-white/40"} />
      <path d="M8.2 11.2a3.8 3.8 0 0 0 7.6 0M12 15v4.2M9.6 19.4h4.8" stroke="white" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function PeopleTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${iconBox} ${className}`} aria-hidden>
      {/* Two profile cards stacked: a list of people to meet. */}
      <rect x="3" y="4" width="18" height="7" rx="2" className={active ? "fill-white/25" : "fill-white/10"} stroke="white" strokeOpacity={active ? 0.9 : 0.5} strokeWidth="1.3" />
      <rect x="3" y="13" width="18" height="7" rx="2" className={active ? "fill-white/25" : "fill-white/10"} stroke="white" strokeOpacity={active ? 0.9 : 0.5} strokeWidth="1.3" />
      <circle cx="7" cy="7.5" r="1.7" className={active ? "fill-[#e8e8e4]" : "fill-white/45"} />
      <circle cx="7" cy="16.5" r="1.7" className={active ? "fill-[#e8e8e4]" : "fill-white/45"} />
      <path d="M10.5 7.5h7M10.5 16.5h5" stroke="white" strokeOpacity={active ? 0.9 : 0.5} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function RandomTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${iconBox} ${className}`} aria-hidden>
      {/* A die: meeting someone by chance (창구 Spin). */}
      <rect x="4" y="4" width="16" height="16" rx="3.5" className={active ? "fill-white/25" : "fill-white/10"} stroke="white" strokeOpacity={active ? 0.9 : 0.5} strokeWidth="1.3" />
      <circle cx="8.5" cy="8.5" r="1.4" className={active ? "fill-platinum" : "fill-white/45"} />
      <circle cx="12" cy="12" r="1.4" className={active ? "fill-platinum" : "fill-white/45"} />
      <circle cx="15.5" cy="15.5" r="1.4" className={active ? "fill-platinum" : "fill-white/45"} />
    </svg>
  );
}

export function MessagesTabIcon({ active, className = "" }: TabIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${iconBox} ${className}`} aria-hidden>
      {/* Two speech bubbles: a conversation between two people. */}
      <path d="M3.5 5.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9l-3 2.5v-2.5h-.5a2 2 0 0 1-2-2z" className={active ? "fill-white/25" : "fill-white/10"} stroke="white" strokeOpacity={active ? 0.9 : 0.5} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M18 9h.5a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H18v2.5L15 18h-4a2 2 0 0 1-2-2v-1" className={active ? "fill-[#e8e8e4]/30" : "fill-white/5"} stroke="white" strokeOpacity={active ? 0.9 : 0.5} strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

export const TAB_ICON_META: Record<
  TabId,
  {
    Icon: (props: TabIconProps) => ReactElement;
    activeBg: string;
    idleBg: string;
  }
> = {
  map: {
    Icon: HomeTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  exam: {
    Icon: ExamTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  scenes: {
    Icon: ScenesTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  reading: {
    Icon: ReadingTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  my: {
    Icon: MyTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  log: {
    Icon: LogTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  chat: {
    Icon: ChatTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  roleplay: {
    Icon: RoleplayTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  video: {
    Icon: VideoTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  vocab: {
    Icon: VocabTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  rooms: {
    Icon: RoomsTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  messages: {
    Icon: MessagesTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  // 대화 목록(AI 튜터 + 사람): 채팅과 같은 말풍선.
  talk: {
    Icon: ChatTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  people: {
    Icon: PeopleTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
  random: {
    Icon: RandomTabIcon,
    activeBg: "bg-white/10 tb-glow-platinum",
    idleBg: "hover:bg-white/5",
  },
};

/**
 * 화면 머리 제목 = 그 탭의 아이콘(하단 탭과 같은 그림, 사용자 2026-11-02 "각 상위 탭들의 텍스트를 아이콘으로").
 * 이름은 aria-label·title로만.
 */
export function TabTitle({ tab, label }: { tab: TabId; label: string }) {
  const { Icon } = TAB_ICON_META[tab];
  return (
    <h1 aria-label={label} title={label} data-tab-title={tab} className="flex items-center">
      <Icon active className="h-7 w-7" />
    </h1>
  );
}

/** 검색칸 안 돋보기(사용자 2026-11-28 "검색창엔 텍스트 없이 아이콘만") — 칸 앞쪽에 겹쳐 둔다, 이름은 칸의 aria-label. */
export function SearchFieldIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500">
      <circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="2" />
      <path d="M15.5 15.5 20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
