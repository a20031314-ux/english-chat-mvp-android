/**
 * AI 채팅 화면 스위치 — 사용자 2026-12-29 "채팅에있는 문장분석, 자동수정기능 이런것만 뽑아놓고 일단 숨기는식이 낫지않을까",
 * 2026-12-30 "구독 중인 사람에겐 남기기".
 *
 * 숨기는 것: AI 채팅 화면(ChatWindow)과 그리로 가는 문. 회화 탭 문장 고치기도 숨김(lib/sentenceFixOpen.ts).
 * 보이는 사람: 숨기기 전부터 구독 중인 사람(billing/plans.ts subscribedBeforeChatHidden) — 구독이 끝나면 숨는다.
 *   무료·새 구독·초대 보상·운영자 계정에는 안 보인다. 값은 요금을 확인할 때(billing/billingService.ts) 이 폰에 적어 둔다.
 * 지우지 않는다: 화면 코드·문구·서버 API·이 폰의 지난 대화는 그대로 — 모두에게 다시 열려면 AI_CHAT_OPEN을 true로.
 * 켜진 화면이 필요하면 NEXT_PUBLIC_AI_CHAT=1로 빌드한다.
 * 화면은 lib/useAiChatOpen.ts로 읽는다(이 파일은 서버 코드도 거쳐 가져가서 React를 안 쓴다).
 */
const AI_CHAT_OPEN = false;

const CHAT_KEPT_KEY = "ec_chat_kept";
const listeners = new Set<() => void>();

export function aiChatOpen(): boolean {
  return AI_CHAT_OPEN || process.env.NEXT_PUBLIC_AI_CHAT?.trim() === "1" || keptSubscriber();
}

/** 숨기기 전부터 구독 중인 사람인지(이 폰에 적어 둔 값) — 영상 학습 탭도 같은 값을 본다(lib/videoOpen.ts). */
export function keptSubscriber(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(CHAT_KEPT_KEY) === "1";
  } catch {
    return false;
  }
}

/** 요금을 확인한 쪽이 적는다: 숨기기 전부터 구독 중인지. */
export function setChatKept(kept: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if ((window.localStorage.getItem(CHAT_KEPT_KEY) === "1") === kept) return;
    if (kept) window.localStorage.setItem(CHAT_KEPT_KEY, "1");
    else window.localStorage.removeItem(CHAT_KEPT_KEY);
  } catch {
    return;
  }
  for (const listener of listeners) listener();
}

export function subscribeAiChat(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
