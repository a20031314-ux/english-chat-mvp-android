/**
 * AI 채팅 화면 스위치 — 사용자 2026-12-29 "채팅에있는 문장분석, 자동수정기능 이런것만 뽑아놓고 일단 숨기는식이 낫지않을까".
 *
 * 숨기는 것: AI 채팅 화면(ChatWindow)과 그리로 가는 문. 고침·분석은 회화 탭 문장 고치기(components/SentenceFix.tsx)가 한다.
 * 지우지 않는다: 화면 코드·문구·서버 API·이 폰의 지난 대화는 그대로 — 다시 열려면 AI_CHAT_OPEN을 true로.
 * 켜진 화면이 필요하면 NEXT_PUBLIC_AI_CHAT=1로 빌드한다.
 */
const AI_CHAT_OPEN = false;

export function aiChatOpen(): boolean {
  return AI_CHAT_OPEN || process.env.NEXT_PUBLIC_AI_CHAT?.trim() === "1";
}
