/**
 * 영어 말고 다른 언어를 새로 배우기 시작하는 문 — 사용자 2026-12-31 "다른언어는 일단 숨겨줘".
 *
 * 숨기는 것: 처음 설치의 배울 언어 고르기, 언어 설정의 배울 언어 국기 모음, 프로필의 배우는 언어 칩에서 영어 밖의 언어.
 * 그대로 두는 것: 이미 다른 언어를 배우던 사람의 그 언어와 기록(lib/myLanguages.ts offeredLanguages), 앱 언어 14개.
 * 지우지 않는다: 언어마다의 화면·문구·자료·서버는 그대로 — 다시 열려면 OTHER_LANGUAGES_OPEN을 true로.
 * 점검용으로 켠 화면이 필요하면 NEXT_PUBLIC_ALL_LANGUAGES=1로 빌드한다.
 */
const OTHER_LANGUAGES_OPEN = false;

export function otherLanguagesOpen(): boolean {
  return OTHER_LANGUAGES_OPEN || process.env.NEXT_PUBLIC_ALL_LANGUAGES?.trim() === "1";
}
