/**
 * 공지·제보 게시판(공지는 앱 맨 위 한 줄, 제보는 MY — 사용자 2026-12-29 "커뮤니티는 공지, 제보용 단일게시판으로 한정").
 * 공지는 운영자만(/ops) 쓰고 맨 위, 제보는 로그인한 사람이 쓰고 답변은 운영자만. 이름·프로필은 어디에도 내보내지 않는다.
 * 저장은 server/noticeBoardStore.ts. 숨긴 커뮤니티 게시판(rooms/board.ts)과는 글이 섞이지 않는다.
 */
export const NOTICE_TEXT_MAX = 2000;
export const NOTICE_PAGE = 20;
/** 한 사람이 하루에 게시판에 올리는 제보(운영자에게만 보내기는 lib/feedback.ts 한도). */
export const REPORTS_PER_DAY = 5;
/** 서로 다른 사람이 이만큼 신고하면 운영자가 볼 때까지 가린다. */
export const HIDE_AT_FLAGS = 3;

export type NoticeKind = "notice" | "report";

/** 화면에 내려가는 글 — 누가 썼는지는 "나"인지만. */
export type NoticeItem = {
  id: string;
  text: string;
  at: number;
  mine: boolean;
  reply: { text: string; at: number } | null;
};

export type NoticeList = {
  notices: NoticeItem[];
  reports: NoticeItem[];
  /** 다음 쪽 자리, 끝이면 null. */
  next: number | null;
  /** 내가 차단해 글을 가린 사람 수. */
  muted: number;
};

/** 운영자(/ops)가 보는 글. */
export type OpsNoticeItem = {
  id: string;
  kind: NoticeKind;
  /** 제보를 쓴 계정, 공지는 "ops". */
  author: string;
  text: string;
  en: string;
  at: number;
  reply: { text: string; en: string; at: number } | null;
  flags: number;
  hidden: boolean;
};

export function isNoticeId(value: unknown): value is string {
  return typeof value === "string" && /^nb_[a-z0-9]{8,32}$/.test(value);
}

/** 운영자가 쓴 글은 한국어 원문, 다른 앱 언어에는 영어(안 적었으면 원문). */
export function operatorText(row: { text: string; en?: string }, ui: string): string {
  return ui === "ko" ? row.text : row.en || row.text;
}

const SEEN_KEY = "noticeSeen.v1";
export function readNoticeSeen(): number {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}
export function writeNoticeSeen(at: number): void {
  try {
    localStorage.setItem(SEEN_KEY, String(at));
  } catch {
    // 못 남기면 점이 다시 보일 뿐.
  }
}
