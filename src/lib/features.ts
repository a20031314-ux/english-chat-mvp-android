/** 하단 탭 id(AppHome `AppTab`과 같은 이름). exam = 시험, talk = 회화, scenes = 영상 회화, my = MY(내가 남긴 것), map = 홈, log = 기록. */
export type BottomTabId = "map" | "exam" | "talk" | "scenes" | "reading" | "video" | "people" | "rooms" | "log" | "my";

/**
 * 하단 탭(창구 모드 제외) — 시험이 있는 학습 언어(영어)는 시험 · 회화 · 영상 회화 · MY, 없는 언어는 홈 · 회화 · 기록(사용자 2026-12-29 · 12-31).
 * - social: 플랫폼에 사람 기능이 있는지(커뮤니티 숨김·iOS 1차는 없음). 있으면 회화 뒤에 사람 · Room.
 * - talk: 회화 안에 열 것이 있는지(통화·AI 채팅·사람 가운데 하나) — iOS 첫 출시에는 통화가 없어 탭도 없다(lib/platform.ts voiceCallAvailable).
 * - exam: 이 학습 언어에 시험이 있는지(lib/exams.ts — 영어만).
 * - video: 옛 영상 학습 탭이 남은 사람인지(lib/videoOpen.ts).
 * AI 채팅·통화는 탭이 아니라 회화 안에서 열린다.
 */
export function bottomTabs({ social, talk, exam, video }: { social: boolean; talk: boolean; exam: boolean; video: boolean }): BottomTabId[] {
  return [
    exam ? "exam" : "map",
    ...(talk ? (["talk"] as const) : []),
    ...(exam ? (["scenes"] as const) : []),
    ...(social ? (["people", "rooms"] as const) : []),
    ...(video ? (["video"] as const) : []),
    ...(exam ? (["reading"] as const) : []),
    exam ? "my" : "log",
  ];
}
