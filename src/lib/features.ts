/** 하단 탭 id(AppHome `AppTab`과 같은 이름). exam = 시험, talk = 회화, scenes = 영상 학습, video = 옛 영상 학습, my = MY(내가 남긴 것), map = 홈, log = 기록. */
export type BottomTabId = "map" | "exam" | "talk" | "scenes" | "reading" | "video" | "people" | "rooms" | "log" | "my";

/**
 * 하단 탭(창구 모드 제외, 사용자 2027-01-01) — 시험이 있는 학습 언어(영어)는 홈 · 시험 · 회화 · 영상 학습 · 읽기 · MY, 없는 언어는 홈 · 회화 · 기록.
 * - social: 플랫폼에 사람 기능이 있는지(커뮤니티 숨김·iOS 1차는 없음). 있으면 사람 · Room이 더해진다.
 * - talk: 회화 안에 열 것이 있는지(통화·AI 채팅·사람 가운데 하나) — iOS 첫 출시에는 통화가 없어 탭도 없다(lib/platform.ts voiceCallAvailable).
 * - exam: 이 학습 언어에 시험이 있는지(lib/exams.ts — 영어만).
 * - video: 옛 영상 학습 탭이 남은 사람인지(lib/videoOpen.ts) — 영어는 탭이 아니라 영상 학습 맨 위의 줄로 연다.
 * AI 채팅·통화는 탭이 아니라 회화 안에서 열린다.
 */
export function bottomTabs({ social, talk, exam, video }: { social: boolean; talk: boolean; exam: boolean; video: boolean }): BottomTabId[] {
  return [
    "map",
    ...(exam ? (["exam"] as const) : []),
    ...(talk ? (["talk"] as const) : []),
    ...(exam ? (["scenes"] as const) : []),
    ...(social ? (["people", "rooms"] as const) : []),
    ...(video && !exam ? (["video"] as const) : []),
    ...(exam ? (["reading"] as const) : []),
    exam ? "my" : "log",
  ];
}
