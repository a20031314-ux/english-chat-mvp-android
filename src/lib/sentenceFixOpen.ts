/**
 * 회화 탭 "문장 고치기" 스위치 — 사용자 2026-12-31 "그냥 숨겨줘".
 *
 * 숨기는 것: 회화 탭 입력칸과 고친 문장 목록, 사용법 구조도의 줄, 결제 화면의 횟수.
 * 지우지 않는다: 화면 코드·문구·서버(/api/chat fixOnly)·이 폰의 고친 문장은 그대로 — 다시 열려면 SENTENCE_FIX_OPEN을 true로.
 * 점검용으로 켠 화면이 필요하면 NEXT_PUBLIC_SENTENCE_FIX=1로 빌드한다.
 */
const SENTENCE_FIX_OPEN = false;

export function sentenceFixOpen(): boolean {
  return SENTENCE_FIX_OPEN || process.env.NEXT_PUBLIC_SENTENCE_FIX?.trim() === "1";
}
