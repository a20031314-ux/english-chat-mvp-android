/**
 * 영어 말고 다른 언어를 배우는 기능 — 사용자 2026-12-31 "영어 외 타 언어기능은 그냥 숨겨줘".
 *
 * 숨긴 동안 배우는 언어는 누구나 영어 하나다: 다른 언어를 배우던 사람도 영어로 열리고(learningLanguages.ts readStoredTargetLanguage),
 * 상단바 국기와 프로필의 배우는 언어에 영어 밖의 언어가 없다. 앱 언어 14개는 그대로.
 * 지우지 않는다: 이 폰과 서버의 기록, 마지막에 배우던 언어(appTargetLanguage), 언어마다의 화면·문구·자료·서버 —
 * 다시 열려면 OTHER_LANGUAGES_OPEN을 true로. 그러면 배우던 언어와 기록이 그대로 이어진다.
 * 점검용으로 켠 화면이 필요하면 NEXT_PUBLIC_ALL_LANGUAGES=1로 빌드한다.
 */
const OTHER_LANGUAGES_OPEN = false;

export function otherLanguagesOpen(): boolean {
  return OTHER_LANGUAGES_OPEN || process.env.NEXT_PUBLIC_ALL_LANGUAGES?.trim() === "1";
}
