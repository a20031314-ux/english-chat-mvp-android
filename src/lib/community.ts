/**
 * 커뮤니티(사람 사이 기능) 전체 스위치 — 사용자 2026-12-29 "커뮤니티기능은 숨기고".
 *
 * 숨기는 것: 대화 탭의 1:1·단체방·팀, 사람 탭(목록·게시판·아이콘), Room, 랜덤 연결, 친구 초대 버튼, 웹 창구(Moyeo·Pingo·Spin).
 * 지우지 않는다: 화면 코드·문구·서버 API·저장된 것은 그대로 — 다시 열려면 COMMUNITY_OPEN을 true로.
 * 점검·캡처처럼 켜진 화면이 필요하면 NEXT_PUBLIC_COMMUNITY=1로 빌드한다.
 * 화면은 이 값을 직접 읽지 않고 `platform.ts` socialFeaturesEnabled()를 본다(iOS 조건까지 한곳에서).
 * next.config.ts도 읽으므로 다른 모듈을 import하지 않는다.
 */
const COMMUNITY_OPEN = false;

export function communityOpen(): boolean {
  return COMMUNITY_OPEN || process.env.NEXT_PUBLIC_COMMUNITY?.trim() === "1";
}
