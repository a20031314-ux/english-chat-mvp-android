/**
 * 사용법(?) 스위치 — 사용자 2026-12-31 "전부 정리"(이전 기능·개편 기능 비교).
 *
 * 숨기는 것: 사용법을 여는 버튼 모두 — 상단바 ?, 퀴즈·배운 것·단어 사전 머리의 ?, 새로워진 점 "자세히".
 * 사용법 그림이 옛 화면이고 시험 장이 없어서다. 새 화면으로 그림을 다시 찍고 시험 장을 넣으면 GUIDE_OPEN을 true로.
 * 지우지 않는다: 창·장면 그림·서버(/api/guide)는 그대로(Play의 옛 앱이 계속 부른다).
 * 점검용으로 켠 화면이 필요하면 NEXT_PUBLIC_GUIDE=1로 빌드한다.
 */
const GUIDE_OPEN = false;

export function guideOpen(): boolean {
  return GUIDE_OPEN || process.env.NEXT_PUBLIC_GUIDE?.trim() === "1";
}
